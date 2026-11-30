/** A made-up 22-car grid (11 teams × 2) for tests. Names are placeholders, not real drivers. */
import type { Driver, Team } from '../types.ts';
import type { WeekendDef } from '../templates.ts';
import type { ClassifiedRow } from '../rules.ts';

export const teams: Team[] = Array.from({ length: 11 }, (_, i) => ({ id: `t${i + 1}`, name: `Team ${String.fromCharCode(65 + i)}` }));
export const drivers: Driver[] = teams.flatMap((t, i) => [
  { id: `d${i * 2 + 1}`, name: `Driver ${String(i * 2 + 1).padStart(2, '0')}`, teamId: t.id },
  { id: `d${i * 2 + 2}`, name: `Driver ${String(i * 2 + 2).padStart(2, '0')}`, teamId: t.id },
]);
export const teamOf = (id: string) => drivers.find((d) => d.id === id)?.teamId;

export function weekend(sprint = false): WeekendDef {
  return {
    name: 'Test Grand Prix',
    sprint,
    drivers,
    teams,
    teammateBattles: [['d1', 'd2'], ['d5', 'd6']],
    q3Watch: ['d11'],
    q1Watch: ['d15', 'd17', 'd19', 'd21'],
    topTenWatch: ['d9'],
  };
}

/** Classification with drivers in the given order, everyone finishing unless overridden. */
export function classify(order: string[], over: Record<string, Partial<ClassifiedRow>> = {}): ClassifiedRow[] {
  return order.map((driverId, i) => ({ driverId, position: i + 1, status: 'finished', grid: i + 1, ...over[driverId] }));
}
export const ids = (n = 22) => Array.from({ length: n }, (_, i) => `d${i + 1}`);
