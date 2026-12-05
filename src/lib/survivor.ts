/**
 * SURVIVOR: one driver per race weekend who has to finish on the podium. Any driver, any week
 * (from December 2026; repeats used to be barred, usedDrivers below is kept for history).
 * Worked out entirely from the settled race podium question, so it always agrees with the results.
 * Pure; see __tests__/survivor.test.ts.
 *
 * Rules:
 *  - You're in from your first pick. Entries close once ENTRY_ROUNDS race weekends have locked,
 *    counting from the first race anyone picked for (so it can start mid-season).
 *  - Each weekend: your driver on the podium → you survive. Off it → out.
 *  - Once you're in, a weekend with no pick puts you out.
 *  - A cancelled race, or one whose podium was voided, doesn't count: nobody goes out.
 *  - If everyone still in goes out on the same weekend, they all stay in (nobody wins by default).
 */
export const ENTRY_ROUNDS = 4;

export interface SurvivorWeekend {
  id: string;
  round: number;
  name: string;
  /** when the race locks (lights out) */
  locksAt: string;
  /** 'podium' = the three driver ids; 'void' = race didn't count; null = not settled yet */
  result: string[] | 'void' | null;
}
export interface SurvivorPick { user_id: string; weekend_id: string; driver_id: string }

export type Outcome = 'survived' | 'out' | 'void' | 'pending' | 'no_pick' | 'saved';
export interface Round { weekendId: string; round: number; driver: string | null; outcome: Outcome }
export interface Player { userId: string; alive: boolean; outRound: number | null; joinedRound: number; rounds: Round[]; survived: number }
export interface SurvivorState {
  players: Player[];
  /** the weekend you can pick for now (the next race that hasn't locked), if any */
  current: SurvivorWeekend | null;
  entriesOpen: boolean;
  /** last one standing, once there's exactly one left after at least one round */
  winner: string | null;
}

const locked = (w: SurvivorWeekend, now: number) => Date.parse(w.locksAt) <= now;

export function survivorState(weekends: SurvivorWeekend[], picks: SurvivorPick[], now: number): SurvivorState {
  const ordered = [...weekends].sort((a, b) => a.round - b.round);
  // the entry window counts from the first race anyone picked for (so a season can start mid-way)
  const picked = new Set(picks.map((p) => p.weekend_id));
  const start = ordered.find((w) => picked.has(w.id))?.round ?? Infinity;
  const lockedRounds = ordered.filter((w) => w.round >= start && locked(w, now) && w.result !== 'void');
  const entryCutoff = lockedRounds[ENTRY_ROUNDS - 1]?.round ?? Infinity; // last round you could join on
  const byUser = new Map<string, Map<string, string>>();
  for (const p of picks) {
    if (!byUser.has(p.user_id)) byUser.set(p.user_id, new Map());
    byUser.get(p.user_id)!.set(p.weekend_id, p.driver_id);
  }

  // who joined when (first pick on a weekend inside the entry window)
  const players: Player[] = [];
  for (const [userId, mine] of byUser) {
    const first = ordered.find((w) => mine.has(w.id));
    if (!first || first.round > entryCutoff) continue;
    players.push({ userId, alive: true, outRound: null, joinedRound: first.round, rounds: [], survived: 0 });
  }

  for (const w of ordered) {
    const isLocked = locked(w, now);
    const goingOut: Player[] = [];
    for (const p of players) {
      if (w.round < p.joinedRound || !p.alive) continue;
      const driver = byUser.get(p.userId)!.get(w.id) ?? null;
      let outcome: Outcome;
      if (w.result === 'void') outcome = 'void';
      else if (!isLocked) outcome = 'pending';
      else if (!driver) outcome = 'no_pick';
      else if (w.result === null) outcome = 'pending';
      else outcome = w.result.includes(driver) ? 'survived' : 'out';
      p.rounds.push({ weekendId: w.id, round: w.round, driver, outcome });
      if (outcome === 'survived') p.survived++;
      if (outcome === 'out' || outcome === 'no_pick') goingOut.push(p);
    }
    const aliveBefore = players.filter((p) => p.alive);
    if (goingOut.length && goingOut.length === aliveBefore.length) {
      // everyone left fell at once: they all stay in
      for (const p of goingOut) p.rounds[p.rounds.length - 1].outcome = 'saved';
    } else {
      for (const p of goingOut) { p.alive = false; p.outRound = w.round; }
    }
  }

  const current = ordered.find((w) => !locked(w, now) && w.result !== 'void') ?? null;
  const alive = players.filter((p) => p.alive);
  const anyRoundDone = players.some((p) => p.rounds.some((r) => r.outcome === 'out' || r.outcome === 'survived' || r.outcome === 'no_pick'));
  players.sort((a, b) => Number(b.alive) - Number(a.alive) || (b.outRound ?? Infinity) - (a.outRound ?? Infinity) || b.survived - a.survived);
  return {
    players,
    current,
    entriesOpen: lockedRounds.length < ENTRY_ROUNDS,
    winner: alive.length === 1 && players.length > 1 && anyRoundDone ? alive[0].userId : null,
  };
}

/** Drivers you've already used this season (cancelled / voided races hand the driver back). */
export function usedDrivers(userId: string, weekends: SurvivorWeekend[], picks: SurvivorPick[], exceptWeekend?: string): Set<string> {
  const counted = new Set(weekends.filter((w) => w.result !== 'void').map((w) => w.id));
  return new Set(picks.filter((p) => p.user_id === userId && p.weekend_id !== exceptWeekend && counted.has(p.weekend_id)).map((p) => p.driver_id));
}
