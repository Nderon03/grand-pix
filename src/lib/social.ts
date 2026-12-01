/**
 * The social layer, all worked out from settled scores (pure functions, see __tests__/social.test.ts):
 *  - rivals: one from your groups and one from the whole world, picked at random but kept for the season
 *  - streaks: weekends played in a row
 *  - season awards for a group, once the season's last race is in
 */
import type { ScoreRow } from './types';

// ── Rivals ──────────────────────────────────────────────────────────────────────────────────
/** A stable 32-bit hash (FNV-1a): the same inputs always pick the same rival. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Random but stable: each candidate gets a score from (season, you, them) and the lowest wins.
 * Someone joining later only takes the spot if they happen to score lower, so your rival doesn't
 * change every time a new player signs up — and it's a fresh draw every season.
 */
function draw(seed: string, me: string, candidates: string[]): string | null {
  let best: string | null = null;
  let bestScore = Infinity;
  for (const c of candidates) {
    if (c === me) continue;
    const s = hash(`${seed}|${me}|${c}`);
    if (s < bestScore) { bestScore = s; best = c; }
  }
  return best;
}

export interface Rivals { group: string | null; world: string | null }

/**
 * One rival from your groups, one from everyone playing this season. The world rival is someone
 * you don't share a group with when possible (a stranger to chase); never the same person twice.
 */
export function pickRivals(seed: string, me: string, groupMates: string[], worldPlayers: string[]): Rivals {
  const group = draw(`${seed}|group`, me, [...new Set(groupMates)]);
  const mates = new Set(groupMates);
  const strangers = worldPlayers.filter((u) => !mates.has(u) && u !== group);
  const world = draw(`${seed}|world`, me, strangers.length ? strangers : worldPlayers.filter((u) => u !== group));
  return { group, world };
}

// ── Streaks ─────────────────────────────────────────────────────────────────────────────────
export interface Streak { current: number; best: number }

/**
 * Weekends played in a row. `settled` is every finished weekend in order (oldest first, across
 * seasons); a weekend counts as played if you have any score in it. The current streak runs back
 * from the latest finished weekend — miss one and it starts again.
 */
export function streakFor(rows: Pick<ScoreRow, 'weekend_id'>[], settled: string[]): Streak {
  const played = new Set(rows.map((r) => r.weekend_id));
  let best = 0;
  let run = 0;
  for (const w of settled) {
    run = played.has(w) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

// ── Season awards (per group) ───────────────────────────────────────────────────────────────
export interface Award { key: string; title: string; icon: string; blurb: string; winners: string[]; value: string }

/**
 * A group's season, in six awards. `rows` are the group's score rows for the season's weekends.
 * Ties share the award. An award nobody earned (no Send Its all season…) is left out.
 * `table`: the group's final standings points (weekends + season picks) — the Champion and the
 * Wooden Spoon follow the table, so they always agree with it.
 */
export function seasonAwards(rows: ScoreRow[], table?: Map<string, number>): Award[] {
  const by = new Map<string, ScoreRow[]>();
  for (const r of rows) by.set(r.user_id, [...(by.get(r.user_id) ?? []), r]);
  const players = [...by.entries()].map(([user, rs]) => {
    const live = rs.flatMap((r) => r.breakdown.filter((b) => !b.void));
    return {
      user,
      points: table?.get(user) ?? rs.reduce((n, r) => n + r.points, 0),
      weekends: new Set(rs.map((r) => r.weekend_id)).size,
      sendIts: live.filter((b) => b.correct && b.share <= 0.25).length,
      pushes: live.filter((b) => b.isPush && b.correct).length,
      podiums: rs.reduce((n, r) => n + r.exact_podiums, 0),
      picks: live.length,
      hit: live.length ? live.filter((b) => b.correct).length / live.length : 0,
    };
  });
  if (!players.length) return [];
  const most = Math.max(...players.map((p) => p.weekends));
  const regulars = players.filter((p) => p.weekends * 2 >= most); // played at least half the season

  const top = (list: typeof players, score: (p: (typeof players)[number]) => number, lowest = false) => {
    if (!list.length) return { winners: [] as string[], value: 0 };
    const v = lowest ? Math.min(...list.map(score)) : Math.max(...list.map(score));
    return { winners: list.filter((p) => score(p) === v).map((p) => p.user), value: v };
  };
  const out: Award[] = [];
  const add = (key: string, title: string, icon: string, blurb: string, r: { winners: string[]; value: number }, value: string, needsValue = true) => {
    if (!r.winners.length || (needsValue && r.value <= 0)) return;
    out.push({ key, title, icon, blurb, winners: r.winners, value });
  };
  const champ = top(players, (p) => p.points);
  add('champion', 'Champion', 'trophy', 'Most points all season', champ, `${champ.value} pts`, false);
  const send = top(players, (p) => p.sendIts);
  add('send_it', 'Send It King', 'flash', 'Most long shots landed', send, `${send.value} Send Its`);
  const push = top(players, (p) => p.pushes);
  add('push', 'Push Master', 'speedometer', 'Most Push Laps landed', push, `${push.value} landed`);
  const pod = top(players, (p) => p.podiums);
  add('podium', 'Podium Prophet', 'podium', 'Most exact podiums', pod, `${pod.value} exact`);
  const sharp = top(regulars, (p) => Math.round(p.hit * 100));
  add('sharp', 'Sharpshooter', 'locate', 'Best hit rate (half the season or more)', sharp, `${sharp.value}% right`);
  // the wooden spoon only makes sense with a few regulars, and never goes to the champion
  if (regulars.length >= 3) {
    const spoon = top(regulars.filter((p) => !champ.winners.includes(p.user)), (p) => p.points, true);
    add('spoon', 'Wooden Spoon', 'restaurant', 'Fewest points among the regulars', spoon, `${spoon.value} pts`, false);
  }
  return out;
}
