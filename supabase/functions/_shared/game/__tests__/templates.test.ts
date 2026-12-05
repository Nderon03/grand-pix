import { buildWeekendCard, scoringSection, yesNo } from '../templates';
import { PUSH_MIN_PENALTY } from '../types';
import { weekend } from './fixtures';

describe('Weekend Card', () => {
  it('Qualifying: pole, gap, one bubble driver, one teammate battle. Race: twelve questions, the last a live call', () => {
    const card = buildWeekendCard(weekend(false));
    expect(new Set(card.map((q) => q.section))).toEqual(new Set(['qualifying', 'race']));
    expect(card.filter((q) => q.section === 'qualifying').map((q) => q.kind)).toEqual(['pole', 'pole_gap', 'reaches_q3', 'teammate_quali']);
    expect(card.filter((q) => q.section === 'race').map((q) => q.kind)).toEqual([
      'podium', 'neutralisation', 'wet_tyres', 'fastest_lap', 'driver_of_the_day', 'top_ten', 'teammate_race', 'non_finishers', 'first_retirement', 'red_flag', 'biggest_climber', 'leader_at_lap',
    ]);
    const live = card.find((q) => q.kind === 'leader_at_lap')!;
    expect(live).toMatchObject({ key: 'r_live_lead_25', pushable: false, minSources: 1, live: { offsetMin: 0, lengthMin: 10 } });
    expect(card.some((q) => q.weekend)).toBe(false);
    // different teammate pairs in qualifying and the race
    expect(card.find((q) => q.kind === 'teammate_quali')!.about).not.toEqual(card.find((q) => q.kind === 'teammate_race')!.about);
  });

  it('the bubble question can be about Q2 instead of Q3', () => {
    const card = buildWeekendCard({ ...weekend(false), stageWatch: { id: 'd16', stage: 'q2' } });
    const q = card.find((x) => x.kind === 'reaches_q2')!;
    expect(q.prompt).toBe('Will Driver 16 reach Q2?');
    expect(q.about).toEqual(['d16']);
  });

  it('a sprint weekend adds Sprint Qualifying and Sprint as their own sections', () => {
    const card = buildWeekendCard(weekend(true));
    expect(new Set(card.map((q) => q.section))).toEqual(new Set(['sprint_qualifying', 'sprint', 'qualifying', 'race']));
    expect(card.filter((q) => q.section === 'sprint_qualifying')).toHaveLength(4);
    expect(card.filter((q) => q.section === 'sprint')).toHaveLength(5);
  });

  it('every section has something to Push on, keys are unique, every wrong Push costs at least the minimum', () => {
    const card = buildWeekendCard(weekend(true));
    expect(new Set(card.map((q) => q.key)).size).toBe(card.length);
    for (const s of ['sprint_qualifying', 'sprint', 'qualifying', 'race']) expect(card.some((q) => q.section === s && q.pushable)).toBe(true);
    for (const q of card) for (const o of q.options) expect(o.pushPenalty).toBeGreaterThanOrEqual(PUSH_MIN_PENALTY);
  });

  it('driver lists are alphabetical (never ordered by who is favourite)', () => {
    const pole = buildWeekendCard(weekend()).find((q) => q.kind === 'pole')!;
    const labels = pole.options.map((o) => o.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    expect(labels).toHaveLength(22);
  });

  it('Driver of the Day always needs an admin; tyre/race-control/lap questions need one source', () => {
    const card = buildWeekendCard(weekend());
    expect(card.find((q) => q.kind === 'driver_of_the_day')!.adminConfirmOnly).toBe(true);
    for (const k of ['neutralisation', 'red_flag', 'wet_tyres', 'fastest_lap'] as const) {
      expect(card.find((q) => q.kind === k)!.minSources).toBe(1);
    }
    expect(card.find((q) => q.kind === 'podium')!.minSources).toBe(2);
  });

  it('yes/no: the likely answer is worth less and costs more when Pushed and wrong', () => {
    const [yes, no] = yesNo(10, 0.8);
    expect(yes.points).toBeLessThan(no.points);
    expect(yes.pushPenalty).toBeGreaterThan(no.pushPenalty);
  });
});

describe('season picks', () => {
  it("WDC, WCC and two more; no Push Lap on any of them", () => {
    const { buildSeasonQuestions } = require('../templates');
    const { drivers, teams } = require('./fixtures');
    const qs = buildSeasonQuestions(drivers, teams);
    expect(qs.map((q: { key: string }) => q.key)).toEqual(['wdc', 'wcc', 'winners', 'first_win']);
    expect(qs.every((q: { pushable: boolean }) => !q.pushable)).toBe(true);
    expect(qs[0].options).toHaveLength(22);
    expect(qs[1].options).toHaveLength(11);
  });
});
