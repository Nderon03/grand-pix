/**
 * Big events: CROWN JEWEL weekends (Monaco, Silverstone, Monza and the Abu Dhabi finale) give
 * special card rewards, better the better you finish. Worked out from global score rows, so they
 * can't be faked. Pure; see __tests__/events.test.ts.
 *
 *  tier 1 — played one
 *  tier 2 — top half (at least 4 players)
 *  tier 3 — top 3 (at least 5 players)
 *  tier 4 — won it outright, ties included (at least 5 players)
 */
export const CROWN_JEWELS = /monaco|british|italian|abu dhabi/i;
export const isCrownJewel = (weekendName: string) => CROWN_JEWELS.test(weekendName);

export const EVENT_TIERS = ['', 'Played a Crown Jewel', 'Top half at a Crown Jewel', 'Top 3 at a Crown Jewel', 'Won a Crown Jewel'] as const;
export const EVENT_TIER_COLOR = ['#74768A', '#D2925A', '#C7CBD3', '#F5C451', '#E5F2FF'];

export interface EventRow { event: string; user_id: string; points: number }

/** Your best tier across all the big events in `rows` (every player's global rows for those events). */
export function eventTier(userId: string, rows: EventRow[]): number {
  const byEvent = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (!byEvent.has(r.event)) byEvent.set(r.event, new Map());
    const m = byEvent.get(r.event)!;
    m.set(r.user_id, (m.get(r.user_id) ?? 0) + r.points);
  }
  let best = 0;
  for (const totals of byEvent.values()) {
    const mine = totals.get(userId);
    if (mine === undefined) continue;
    const field = totals.size;
    const place = 1 + [...totals.values()].filter((p) => p > mine).length; // ties share the place
    let tier = 1;
    if (field >= 4 && place <= Math.ceil(field / 2)) tier = 2;
    if (field >= 5 && place <= 3) tier = 3;
    if (field >= 5 && place === 1) tier = 4;
    best = Math.max(best, tier);
  }
  return best;
}
