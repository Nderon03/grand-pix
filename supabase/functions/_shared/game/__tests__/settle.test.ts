import { reportsFromSource, settleSection, type StoredQuestion } from '../settle';
import { buildWeekendCard } from '../templates';
import type { WeekendData } from '../rules';
import { classify, ids, teamOf, weekend } from './fixtures';

const RACE_START = '2027-03-14T15:00:00Z';
const RACE_END = '2027-03-14T16:40:00Z';

function stored(): StoredQuestion[] {
  return buildWeekendCard(weekend())
    .filter((q) => q.section === 'race' && !q.weekend)
    .map((def) => ({ id: def.key, def, optionIds: Object.fromEntries(def.options.map((o) => [o.key, `${def.key}:${o.key}`])), locksAt: RACE_START }));
}

const order = ids();
const data: WeekendData = {
  race: {
    classification: classify(order, { d1: { bestLapMs: 90_000 }, d22: { status: 'dnf', retiredLap: 20 } }),
    raceControl: [{ at: 't', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }],
    stints: [{ driverId: 'd1', compound: 'HARD', lapStart: 1, lapEnd: 57 }],
    lapLeaders: { 24: 'd2', 25: 'd1' },
  },
};

describe('settling the race section', () => {
  const qs = stored();
  const reports = [
    ...reportsFromSource('openf1', qs, data, teamOf, '2027-03-14T17:00:00Z'),
    // Jolpica gives the classification but no race control or tyres
    ...reportsFromSource('jolpica', qs, { race: { classification: data.race!.classification } }, teamOf, '2027-03-14T17:00:00Z').filter((r) => {
      const k = qs.find((x) => x.id === r.questionId)!.def.kind;
      return !['neutralisation', 'red_flag', 'wet_tyres', 'fastest_lap', 'leader_at_lap'].includes(k);
    }),
  ];
  const base = { questions: qs, reports, data, entryList: order, picks: [], groups: [], endsAt: RACE_END };

  it('everything but Driver of the Day settles automatically; nothing publishes until the admin confirms it', () => {
    const out = settleSection({ ...base, now: new Date('2027-03-14T21:00:00Z') });
    expect(out.complete).toBe(false);
    const open = out.outcomes.filter((o) => o.state !== 'settled' && o.state !== 'void');
    expect(open.map((o) => o.key)).toEqual(['r_dotd']);
  });

  it('after the admin confirms and the 30-minute cool-down passes, scores are published', () => {
    const admin = { questionId: 'r_dotd', source: 'admin', answer: ['r_dotd:d4'], isAdmin: true, createdAt: '2027-03-14T18:00:00Z' };
    const picks = [
      { userId: 'u1', questionId: 'r_fastest', optionId: 'r_fastest:d1', isPush: true, pickedAt: '2027-03-13T12:00:00Z' },
      { userId: 'u2', questionId: 'r_red', optionId: 'r_red:yes', isPush: true, pickedAt: '2027-03-13T12:00:00Z' },
    ];
    const tooSoon = settleSection({ ...base, reports: [...reports, admin], picks, now: new Date('2027-03-14T16:55:00Z') });
    expect(tooSoon.blocked).toMatch(/Cool-down/);
    const out = settleSection({ ...base, reports: [...reports, admin], picks, now: new Date('2027-03-14T17:11:00Z') });
    expect(out.complete).toBe(true);
    const global = out.scores.filter((s) => s.groupId === null);
    expect(global.find((s) => s.userId === 'u1')!.points).toBeGreaterThan(0);
    expect(global.find((s) => s.userId === 'u2')!.points).toBeLessThan(0);
  });
});
