/**
 * Badges, tiered Bronze / Silver / Gold / Hall of Fame, worked out from your score rows (so they
 * can never disagree with the points). Pure and unit-tested.
 */
import type { ScoreRow } from './types';

export type Tier = 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';
export interface Badge { key: string; name: string; icon: string; color: string; tier: Tier | null; progress: string }

const TIERS: Tier[] = ['Bronze', 'Silver', 'Gold', 'Hall of Fame'];
const TIER_COLOR: Record<Tier, string> = { Bronze: '#D2925A', Silver: '#C7CBD3', Gold: '#F5C451', 'Hall of Fame': '#B07CFF' };

function tiered(key: string, name: string, icon: string, value: number, steps: [number, number, number, number], unit: string): Badge {
  const reached = steps.filter((s) => value >= s).length;
  const tier = reached ? TIERS[reached - 1] : null;
  const next = steps[reached];
  return {
    key, name, icon, tier,
    color: tier ? TIER_COLOR[tier] : '#74768A',
    progress: next === undefined ? `${value} ${unit}` : `${value}/${next} ${unit}`,
  };
}

export function badgesFor(rows: ScoreRow[]): Badge[] {
  const picks = rows.flatMap((r) => r.breakdown.filter((b) => !b.void));
  const sendIts = picks.filter((b) => b.correct && b.share <= 0.25).length;
  const pushes = picks.filter((b) => b.isPush && b.correct).length;
  const podiums = rows.reduce((n, r) => n + r.exact_podiums, 0);
  const weekends = new Set(rows.map((r) => r.weekend_id)).size;
  // a section where every pick was right (at least 4 picks)
  const perfect = rows.filter((r) => {
    const live = r.breakdown.filter((b) => !b.void);
    return live.length >= 4 && live.every((b) => b.correct);
  }).length;
  return [
    tiered('send_it', 'Send It', 'flash', sendIts, [1, 5, 15, 40], 'long shots landed'),
    tiered('push', 'Push Lap', 'speedometer', pushes, [1, 5, 15, 40], 'Pushes landed'),
    tiered('podium', 'Podium Prophet', 'podium', podiums, [1, 3, 6, 10], 'exact podiums'),
    tiered('perfect', 'Perfect Section', 'checkmark-done-circle', perfect, [1, 3, 6, 10], 'perfect sections'),
    tiered('regular', 'Every Weekend', 'calendar', weekends, [3, 10, 20, 24], 'weekends'),
  ];
}
