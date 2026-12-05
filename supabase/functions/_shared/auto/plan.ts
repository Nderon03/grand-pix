/**
 * Autopilot decisions, as pure functions: when a card is built, who the "watch" questions are
 * about, when to remind, when to collect results, which reports are new. Tested; io.ts acts on them.
 */
import { reachesQ2 } from '../game/rules.ts';
import type { ResultReport } from '../game/consensus.ts';

const DAY = 86_400_000;
const MIN = 60_000;

/** Monday 00:00 UTC of the week that contains `iso` — when a Weekend Card is built and published. */
export function mondayOf(iso: string): string {
  const d = new Date(iso);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString();
}

export function cardDue(firstSessionStart: string, now: number): boolean {
  return now >= Date.parse(mondayOf(firstSessionStart)) && now < Date.parse(firstSessionStart);
}

/** "Parc Fermé in 1 hour" nudge window. */
export function reminderDue(locksAt: string, now: number): boolean {
  const t = Date.parse(locksAt);
  return now >= t - 60 * MIN && now < t;
}

/** Start collecting results 20 minutes after the session ends; the engine's cool-down does the rest. */
export function collectDue(endsAt: string, now: number): boolean {
  return now >= Date.parse(endsAt) + 20 * MIN;
}

/**
 * Settled sessions are re-checked every 15 minutes while results are provisional (the first 3
 * hours, when stewards hand out most penalties), then once an hour for 7 days (late penalties,
 * disqualifications). There's always one check just after the 3-hour mark.
 */
export function recheckDue(endsAt: string, now: number, lastCheckedAt: string | null): boolean {
  const end = Date.parse(endsAt);
  if (now > end + 7 * DAY) return false;
  if (!lastCheckedAt) return true;
  const last = Date.parse(lastCheckedAt);
  const finalAt = end + 3 * 60 * MIN;
  if (last < finalAt && now >= finalAt) return true;
  // a minute short of 15/60: the scheduler runs every 15 minutes, give or take a few seconds
  return now - last >= (now < finalAt ? 14 : 59) * MIN;
}

export interface Form { quali: number[]; race: number[] }
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * Who the "watch" questions are about, from recent form (average positions over the last races).
 * Without form (round 1) the entry order is used, rotated by round so it isn't always the same.
 */
export function watchLists(entries: { id: string; teamId: string }[], form: Map<string, Form>, round: number) {
  const n = entries.length;
  const fallback = (id: string) => entries.findIndex((e) => e.id === id) + 1;
  const q = (id: string) => avg(form.get(id)?.quali ?? []) ?? fallback(id);
  const r = (id: string) => avg(form.get(id)?.race ?? []) ?? fallback(id);
  const closest = (score: (id: string) => number, target: number, k: number) =>
    [...entries].sort((a, b) => Math.abs(score(a.id) - target) - Math.abs(score(b.id) - target) || a.id.localeCompare(b.id)).slice(0, k).map((e) => e.id);

  const q3Watch = closest(q, 10.5, 1);
  const q1Watch = closest(q, reachesQ2(n) + 0.5, 5).filter((id) => !q3Watch.includes(id)).slice(0, 4);
  const topTenWatch = closest(r, 10.5, 2).filter((id) => !q3Watch.includes(id)).slice(0, 1);

  const teams = new Map<string, string[]>();
  for (const e of entries) teams.set(e.teamId, [...(teams.get(e.teamId) ?? []), e.id]);
  const pairs = [...teams.values()].filter((p) => p.length === 2).map((p) => [...p].sort() as [string, string])
    .sort((a, b) => Math.abs(q(a[0]) - q(a[1])) - Math.abs(q(b[0]) - q(b[1])) || a[0].localeCompare(b[0]));
  // the closest battles, rotated week to week so every team gets a turn
  const take = Math.min(2, pairs.length);
  const pool = pairs.slice(0, Math.min(pairs.length, 6));
  const teammateBattles = Array.from({ length: take }, (_, i) => pool[(round * take + i) % pool.length]).filter((p, i, a) => a.indexOf(p) === i);
  // one "Will X reach Q2/Q3?": alternate bubbles week to week, and rotate between the three
  // drivers closest to it, so it isn't always the same name
  const stage: 'q2' | 'q3' = round % 2 ? 'q3' : 'q2';
  const near = closest(q, stage === 'q3' ? 10.5 : reachesQ2(n) + 0.5, 3);
  const stageWatch = near.length ? { id: near[Math.floor(round / 2) % near.length], stage } : undefined;
  return { q3Watch, q1Watch, topTenWatch, teammateBattles, stageWatch };
}

/** Only reports whose answer changed since that source last said something are written again. */
export function changedReports(existing: Pick<ResultReport, 'questionId' | 'source' | 'answer' | 'createdAt'>[], fresh: ResultReport[]): ResultReport[] {
  return fresh.filter((f) => {
    const prev = existing.filter((e) => e.questionId === f.questionId && e.source === f.source).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return !prev || JSON.stringify(prev.answer) !== JSON.stringify(f.answer);
  });
}

/** Notification copy. Never a result — Spoiler Shield applies to pushes too. */
export const MESSAGES = {
  newCard: (name: string) => ({ title: 'Weekend Card is out', body: `${name}: make your picks before Parc Fermé.` }),
  reminder: (section: string, left: number) => ({ title: 'Parc Fermé in 1 hour', body: `${section}: ${left} pick${left === 1 ? '' : 's'} to go.` }),
  liveSoon: (name: string, mins: number) => ({ title: 'Live call at lights out', body: `${name} starts in ${mins} min. Watch the start, then call who leads after lap 25. Open for 10 minutes.` }),
  gridSet: (section: string) => ({ title: 'The grid’s set', body: `${section} picks are open until lights out.` }),
  results: (section: string, name: string) => ({ title: 'Results are in', body: `${section} · ${name}. Tap to reveal.` }),
  corrected: (name: string) => ({ title: 'Score updated', body: `An official change at ${name}. Your points have been updated.` }),
  /** with Spoiler Shield off: by how much */
  correctedBy: (name: string, section: string, delta: number, total: number) => ({
    title: delta > 0 ? `Score updated: +${delta} pt${delta === 1 ? '' : 's'}` : `Score updated: ${delta} pt${delta === -1 ? '' : 's'}`,
    body: `An official change at ${name} ${delta > 0 ? 'gave you' : 'cost you'} ${Math.abs(delta)} pt${Math.abs(delta) === 1 ? '' : 's'}. ${section}: ${total} pts.`,
  }),
  seasonOpen: (year: number) => ({ title: `${year} season picks are open`, body: 'Call your champions. The earlier, the more it pays.' }),
};
