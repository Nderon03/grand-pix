/**
 * The scoring engine. A pure function of (questions, final answers, picks, membership) → points.
 * Scores are never edited by hand: re-running this after a correction always gives the right totals.
 *
 * Same rules as BOOKED IT (Bold Call, the ×5 cap, futures early bonus, tie-breaks), with the F1
 * changes: one Push Lap per SECTION (not per card), a wrong Push Lap always costs at least
 * PUSH_MIN_PENALTY, the ordered podium question, and picks on a driver who wasn't in the session
 * voided for that player only.
 */
import { PUSH_MIN_PENALTY } from './types.ts';

export interface ScoringOption {
  id: string;
  points: number;
  pushPenalty: number;
}

export interface ScoringQuestion {
  id: string;
  /** Push Laps are counted per section */
  section: string;
  status: 'settled' | 'void';
  /** for ordered questions (podium), in order: P1, P2, P3 */
  correctOptionIds: string[];
  options: ScoringOption[];
  pushable: boolean;
  /** ISO time picks closed for this question (its section's Parc Fermé) */
  locksAt: string;
  /** ISO time picks opened (futures early-call bonus) */
  opensAt?: string | null;
  earlyBonus?: boolean;
  /** how many options a player picks (podium = 3) */
  picks?: number;
  ordered?: boolean;
  orderBonus?: number;
  /** ordered questions: extra points for each pick in exactly the right slot (not multiplied) */
  slotBonus?: number;
  /** options whose picks are void for the player who made them (driver not in the session) */
  voidOptionIds?: string[];
}

export interface ScoringPick {
  userId: string;
  questionId: string;
  optionId: string;
  isPush: boolean;
  /** for ordered questions: 1, 2, 3 */
  slot?: number | null;
  /** ISO time the current pick was made (changing a pick resets it) */
  pickedAt: string;
}

export interface Member {
  userId: string;
  joinedAt: string;
  leftAt?: string | null;
}

export interface PickScore {
  questionId: string;
  optionId: string;
  slot?: number | null;
  correct: boolean;
  isPush: boolean;
  void: boolean;
  /** share of the comparison pool that made this pick (0–1) */
  share: number;
  boldMultiplier: number;
  earlyMultiplier: number;
  /** the right-place bonus inside `points` (ordered questions) */
  slotBonus?: number;
  points: number;
}

export interface UserScore {
  userId: string;
  points: number;
  correct: number;
  /** correct picks that ≤25% of the pool made ("Send It") */
  boldCorrect: number;
  /** exact podium orders called */
  exactPodiums: number;
  /** earliest pick time — final tie-break */
  firstPickAt: string;
  picks: PickScore[];
}

/** Groups smaller than this compare against everyone's picks instead of the group's. */
export const MIN_GROUP_FOR_GROUP_SHARE = 3;
/** Groups at least this big award the "only one who called it" bonus. */
export const MIN_GROUP_FOR_SOLE_BONUS = 4;
export const SOLE_CALLER_MULTIPLIER = 3;
export const MAX_BOLD_MULTIPLIER = 3;
/** A right Push Lap is ×2, rising to ×3 the fewer people made that pick. */
export const MAX_PUSH_MULTIPLIER = 3;
/** No single pick is worth more than ×5 its base points — a Send It can win a weekend, not a season. */
export const MAX_PICK_MULTIPLIER = 5;
export const BOLD_SHARE_THRESHOLD = 0.25;
export const MAX_EARLY_BONUS = 0.5;

function isMemberAt(m: Member, at: string): boolean {
  const t = Date.parse(at);
  return Date.parse(m.joinedAt) <= t && (!m.leftAt || Date.parse(m.leftAt) > t);
}

/**
 * Bold Call multiplier from the share of the pool that made the (correct) pick.
 *   75%+ picked it → ×1 · 50% → ×1.67 · 25% → ×2.5 · 10% or fewer → ×3 (the cap).
 */
export function boldMultiplier(share: number, sole: boolean): number {
  if (sole) return SOLE_CALLER_MULTIPLIER;
  return Math.round(Math.min(MAX_BOLD_MULTIPLIER, Math.max(1, 1.25 / (share + 0.25))) * 100) / 100;
}

/** Right Push Lap: ×2 when half or more made the pick, up to ×3 when hardly anyone did. */
export function pushMultiplier(share: number): number {
  return Math.round(Math.min(MAX_PUSH_MULTIPLIER, 2 + Math.max(0, 0.5 - share) * 2) * 100) / 100;
}

/** Futures: up to +50% for picks made as soon as the question opened, falling to 0 at lock. */
export function earlyMultiplier(q: Pick<ScoringQuestion, 'earlyBonus' | 'opensAt' | 'locksAt'>, pickedAt: string): number {
  if (!q.earlyBonus || !q.opensAt) return 1;
  const open = Date.parse(q.opensAt);
  const lock = Date.parse(q.locksAt);
  if (!(lock > open)) return 1;
  const frac = Math.max(0, Math.min(1, (lock - Date.parse(pickedAt)) / (lock - open)));
  return 1 + MAX_EARLY_BONUS * frac;
}

export interface ScoreCardInput {
  questions: ScoringQuestion[];
  /** every pick on the card, from everyone (used for the global share) */
  allPicks: ScoringPick[];
  /** group members, or null for the global league */
  members: Member[] | null;
}

const later = (a: ScoringPick, b: ScoringPick) => Date.parse(a.pickedAt) >= Date.parse(b.pickedAt);

/** The picks that count: before the lock, on real options, the latest per user per slot. */
function currentPicks(questions: Map<string, ScoringQuestion>, allPicks: ScoringPick[]): ScoringPick[] {
  const latest = new Map<string, ScoringPick>();
  for (const p of allPicks) {
    const q = questions.get(p.questionId);
    if (!q || !q.options.some((o) => o.id === p.optionId)) continue;
    if (Date.parse(p.pickedAt) >= Date.parse(q.locksAt)) continue; // after Parc Fermé: never counts
    const n = q.picks ?? 1;
    if (n > 1 && q.ordered && !(p.slot && p.slot >= 1 && p.slot <= n)) continue;
    const slot = n === 1 ? '' : q.ordered ? `#${p.slot}` : `=${p.optionId}`;
    const k = `${p.userId}|${p.questionId}|${slot}`;
    const prev = latest.get(k);
    if (!prev || later(p, prev)) latest.set(k, p);
  }
  // multi-pick questions: one option at most once per player, and never more than `picks`
  const out: ScoringPick[] = [];
  const seen = new Map<string, ScoringPick[]>();
  for (const p of [...latest.values()].sort((a, b) => Date.parse(b.pickedAt) - Date.parse(a.pickedAt))) {
    const q = questions.get(p.questionId)!;
    const k = `${p.userId}|${p.questionId}`;
    const mine = seen.get(k) ?? [];
    if (mine.length >= (q.picks ?? 1) || mine.some((m) => m.optionId === p.optionId)) continue;
    mine.push(p);
    seen.set(k, mine);
    out.push(p);
  }
  return out;
}

/**
 * Score one card for one league (a group, or global when members is null).
 * Throws if a question is not resolved — a card is only scored once every question is settled or void.
 */
export function scoreCard({ questions, allPicks, members }: ScoreCardInput): UserScore[] {
  const qById = new Map(questions.map((q) => [q.id, q]));
  for (const q of questions) {
    if (q.status !== 'settled' && q.status !== 'void') throw new Error(`question ${q.id} is not resolved`);
    if (q.status === 'settled') {
      if (q.correctOptionIds.length === 0) throw new Error(`question ${q.id} is settled without an answer`);
      for (const id of q.correctOptionIds) {
        if (!q.options.some((o) => o.id === id)) throw new Error(`question ${q.id} has an answer that is not one of its options`);
      }
    }
  }

  const picks = currentPicks(qById, allPicks);

  // one Push Lap per user per SECTION: if more than one slipped through, only the earliest counts
  const pushFor = new Map<string, ScoringPick>();
  for (const p of picks) {
    const q = qById.get(p.questionId)!;
    if (!p.isPush || !q.pushable || (q.picks ?? 1) > 1) continue;
    const k = `${p.userId}|${q.section}`;
    const prev = pushFor.get(k);
    if (!prev || Date.parse(p.pickedAt) < Date.parse(prev.pickedAt)) pushFor.set(k, p);
  }
  const isPushed = (p: ScoringPick) => pushFor.get(`${p.userId}|${qById.get(p.questionId)!.section}`) === p;

  const leagueUsers = (q: ScoringQuestion): Set<string> | null =>
    members ? new Set(members.filter((m) => isMemberAt(m, q.locksAt)).map((m) => m.userId)) : null;

  const results = new Map<string, UserScore>();
  const rowFor = (p: ScoringPick) => {
    const u = results.get(p.userId) ?? { userId: p.userId, points: 0, correct: 0, boldCorrect: 0, exactPodiums: 0, firstPickAt: p.pickedAt, picks: [] };
    if (Date.parse(p.pickedAt) < Date.parse(u.firstPickAt)) u.firstPickAt = p.pickedAt;
    results.set(p.userId, u);
    return u;
  };

  for (const q of questions) {
    const inLeague = leagueUsers(q);
    const qPicks = picks.filter((p) => p.questionId === q.id);
    const leaguePicks = inLeague ? qPicks.filter((p) => inLeague.has(p.userId)) : qPicks;
    const leaguePlayers = new Set(leaguePicks.map((p) => p.userId));
    const groupSized = !inLeague || leaguePlayers.size >= MIN_GROUP_FOR_GROUP_SHARE;
    const pool = groupSized ? leaguePicks : qPicks; // tiny groups compare against everyone
    const poolPlayers = new Set(pool.map((p) => p.userId)).size;
    const countFor = (optionId: string) => pool.filter((p) => p.optionId === optionId).length;
    const voided = new Set(q.voidOptionIds ?? []);

    for (const p of leaguePicks) {
      const option = q.options.find((o) => o.id === p.optionId)!;
      const isPush = isPushed(p);
      const share = poolPlayers ? countFor(p.optionId) / poolPlayers : 1;
      let score: PickScore;
      if (q.status === 'void' || voided.has(p.optionId)) {
        score = { questionId: q.id, optionId: p.optionId, slot: p.slot, correct: false, isPush, void: true, share, boldMultiplier: 1, earlyMultiplier: 1, points: 0 };
      } else {
        const correct = q.correctOptionIds.includes(p.optionId);
        const sole = !!inLeague && groupSized && poolPlayers >= MIN_GROUP_FOR_SOLE_BONUS && correct && countFor(p.optionId) === 1;
        const bold = correct ? boldMultiplier(share, sole) : 1;
        const early = correct ? earlyMultiplier(q, p.pickedAt) : 1;
        const push = isPush && correct ? pushMultiplier(share) : 1;
        let points = correct ? Math.round(option.points * Math.min(MAX_PICK_MULTIPLIER, bold * early * push)) : 0;
        if (isPush && !correct) points = -Math.max(PUSH_MIN_PENALTY, option.pushPenalty ?? 0);
        // podium: the right driver in exactly the right place earns the right-place bonus on top
        const placed = correct && q.ordered && q.slotBonus ? (q.correctOptionIds[(p.slot ?? 0) - 1] === p.optionId ? q.slotBonus : 0) : 0;
        points += placed;
        score = { questionId: q.id, optionId: p.optionId, slot: p.slot, correct, isPush, void: false, share, boldMultiplier: bold, earlyMultiplier: early, ...(q.ordered ? { slotBonus: placed } : {}), points };
      }
      const u = rowFor(p);
      u.points += score.points;
      if (score.correct) u.correct += 1;
      if (score.correct && share <= BOLD_SHARE_THRESHOLD) u.boldCorrect += 1;
      u.picks.push(score);
    }

    // exact order bonus (podium): every slot right
    if (q.status === 'settled' && q.ordered && q.orderBonus) {
      const n = q.picks ?? 1;
      for (const userId of leaguePlayers) {
        const mine = leaguePicks.filter((p) => p.userId === userId);
        const exact = mine.length === n && mine.every((p) => q.correctOptionIds[(p.slot ?? 0) - 1] === p.optionId && !voided.has(p.optionId));
        if (exact) {
          const u = results.get(userId)!;
          u.points += q.orderBonus;
          u.exactPodiums += 1;
        }
      }
    }
  }
  return rankScores([...results.values()]);
}

/** Leaderboard order: points, then correct picks, then bold correct picks, then who picked first. */
export function rankScores<T extends Pick<UserScore, 'points' | 'correct' | 'boldCorrect' | 'firstPickAt'>>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.correct - a.correct ||
      b.boldCorrect - a.boldCorrect ||
      Date.parse(a.firstPickAt) - Date.parse(b.firstPickAt),
  );
}

/** The pick to brag about on the Receipt: correct, and made by the smallest share of the pool. */
export function bestReceipt(score: UserScore | undefined): PickScore | null {
  if (!score) return null;
  const correct = score.picks.filter((p) => p.correct);
  if (!correct.length) return null;
  return [...correct].sort((a, b) => a.share - b.share || b.points - a.points)[0];
}
