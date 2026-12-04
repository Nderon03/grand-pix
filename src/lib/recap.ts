/** The numbers and best moments for a season recap, from global score rows. Pure; see __tests__/recap.test.ts. */
import type { ScoreRow } from './types';

export interface RecapNumbers {
  points: number; weekends: number; hitRate: number; sendIts: number; exactPodiums: number;
  bestWeekend: { id: string; points: number } | null;
  /** the right pick the fewest people made (share of the field) */
  boldest: { weekend: string; share: number } | null;
}

export function recapNumbers(all: Pick<ScoreRow, 'weekend_id' | 'group_id' | 'points' | 'exact_podiums' | 'breakdown'>[]): RecapNumbers {
  const rows = all.filter((r) => r.group_id === null);
  const byWeekend = new Map<string, number>();
  for (const r of rows) byWeekend.set(r.weekend_id, (byWeekend.get(r.weekend_id) ?? 0) + r.points);
  let bestWeekend: RecapNumbers['bestWeekend'] = null;
  for (const [id, points] of byWeekend) if (points > 0 && (!bestWeekend || points > bestWeekend.points)) bestWeekend = { id, points };
  const picks = rows.flatMap((r) => r.breakdown.filter((b) => !b.void).map((b) => ({ ...b, weekend: r.weekend_id })));
  let boldest: RecapNumbers['boldest'] = null;
  for (const b of picks) if (b.correct && (!boldest || b.share < boldest.share)) boldest = { weekend: b.weekend, share: b.share };
  return {
    points: rows.reduce((n, r) => n + r.points, 0),
    weekends: byWeekend.size,
    hitRate: picks.length ? picks.filter((b) => b.correct).length / picks.length : 0,
    sendIts: picks.filter((b) => b.correct && b.share <= 0.25).length,
    exactPodiums: rows.reduce((n, r) => n + r.exact_podiums, 0),
    bestWeekend, boldest,
  };
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
