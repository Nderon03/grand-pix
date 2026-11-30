/**
 * A full weekend end to end: friends pick, qualifying and the race happen, the engine settles each
 * section from two sources' data, the server writes the scores, and the leaderboard adds up.
 */
import { buildWeekendCard, scoringSection } from '../../supabase/functions/_shared/game/templates';
import { reportsFromSource, settleSection, type StoredQuestion } from '../../supabase/functions/_shared/game/settle';
import type { WeekendData } from '../../supabase/functions/_shared/game/rules';
import type { Section } from '../../supabase/functions/_shared/game/types';
import { classify, ids, teamOf, weekend } from '../../supabase/functions/_shared/game/__tests__/fixtures';
import { as, card, db, lockNow, sql, user, type Card } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

const order = ids();
const data: WeekendData = {
  qualifying: { classification: classify(order, { d1: { q3Ms: 80_000 }, d2: { q3Ms: 80_050 } }) },
  race: {
    classification: classify(['d2', ...order.filter((d) => d !== 'd2')], { d2: { grid: 2, bestLapMs: 91_000 }, d1: { grid: 1 }, d22: { status: 'dnf', retiredLap: 4 } }),
    raceControl: [{ at: 't', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }],
    stints: [{ driverId: 'd1', compound: 'MEDIUM', lapStart: 1, lapEnd: 57 }],
  },
};
const SINGLE = ['safety_car', 'virtual_safety_car', 'red_flag', 'wet_tyres', 'fastest_lap'];

async function settle(c: Card, section: Section, extraReports: { key: string; option: string }[] = []) {
  const defs = buildWeekendCard(weekend(false)).filter((d) => scoringSection(d) === section);
  const { rows: locks } = await sql(`select q.id, s.locks_at from questions q join sessions s on s.id = q.session_id where q.weekend_id = $1`, [c.weekendId]);
  const stored: StoredQuestion[] = defs.map((def) => ({
    id: c.q[def.key],
    def,
    optionIds: Object.fromEntries(def.options.map((o) => [o.key, c.o[`${def.key}:${o.key}`]])),
    locksAt: locks.find((l) => l.id === c.q[def.key]).locks_at.toISOString(),
  }));
  const now = new Date().toISOString();
  const reports = [
    ...reportsFromSource('openf1', stored, data, teamOf, now),
    ...reportsFromSource('jolpica', stored, { qualifying: { classification: data.qualifying!.classification }, race: { classification: data.race!.classification } }, teamOf, now)
      .filter((r) => !SINGLE.includes(stored.find((s) => s.id === r.questionId)!.def.kind)),
    ...extraReports.map((x) => ({ questionId: c.q[x.key], source: 'admin', answer: [c.o[`${x.key}:${x.option}`]], isAdmin: true, createdAt: now })),
  ];
  const { rows: picks } = await sql(
    `select p.user_id, p.question_id, p.option_id, p.is_push, p.slot, p.picked_at from picks p join questions q on q.id = p.question_id where q.scored_session_id = $1`,
    [c.session[section]],
  );
  const { rows: memberRows } = await sql(`select group_id, user_id, joined_at, left_at from memberships`);
  const groups = [...new Set(memberRows.map((m) => m.group_id))].map((groupId) => ({
    groupId,
    members: memberRows.filter((m) => m.group_id === groupId).map((m) => ({ userId: m.user_id, joinedAt: m.joined_at.toISOString(), leftAt: m.left_at?.toISOString() ?? null })),
  }));
  const out = settleSection({
    questions: stored,
    reports,
    data,
    entryList: order,
    picks: picks.map((p) => ({ userId: p.user_id, questionId: p.question_id, optionId: p.option_id, isPush: p.is_push, slot: p.slot, pickedAt: p.picked_at.toISOString() })),
    groups,
    endsAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
    now: new Date(),
  });
  if (!out.complete) return out;
  await db.query('begin');
  await db.query('set local role service_role');
  await sql('select apply_settlement($1, $2, $3, null)', [
    c.session[section],
    JSON.stringify(out.outcomes.map((o) => ({ id: o.id, status: o.state, correct_option_ids: o.correctOptionIds, void_option_ids: o.voidOptionIds, resolved_by: 'test' }))),
    JSON.stringify(out.scores.map((s) => ({ group_id: s.groupId ?? '', user_id: s.userId, points: s.points, correct: s.correct, bold_correct: s.boldCorrect, exact_podiums: s.exactPodiums, first_pick_at: s.firstPickAt, breakdown: s.picks }))),
  ]);
  await db.query('commit');
  return out;
}

describe('a race weekend', () => {
  it('settles section by section and adds up on the leaderboard', async () => {
    const [ana, ben, cal] = [await user('ana'), await user('ben'), await user('cal')];
    const { rows: [g] } = await as(ana, () => sql(`select * from create_group('Tifosi')`));
    for (const u of [ben, cal]) await as(u, () => sql('select join_group($1)', [g.invite_code]));
    const c = await card();
    const pick = (u: string, key: string, opt: string, push = false, slot = 1) =>
      as(u, () => sql('select submit_pick($1, $2, $3, $4)', [c.q[key], c.o[`${key}:${opt}`], push, slot]));

    // everyone has d1 on pole; only Ana backs d2 to win the race, and she Pushes it
    for (const u of [ana, ben, cal]) await pick(u, 'q_pole', 'd1');
    await pick(ana, 'r_winner', 'd2', true);
    await pick(ben, 'r_winner', 'd1', true);
    await pick(cal, 'r_winner', 'd1');
    // Cal calls the exact podium
    for (const [i, d] of ['d2', 'd1', 'd3'].entries()) await pick(cal, 'r_podium', d, false, i + 1);
    // weekend question, picked before qualifying: no Grand Chelem
    for (const u of [ana, ben, cal]) await pick(u, 'w_chelem', 'no');

    await lockNow(c.session.qualifying);
    const quali = await settle(c, 'qualifying');
    expect(quali.complete).toBe(true);

    await lockNow(c.session.race);
    // Driver of the Day is waiting for an admin, so the race can't be published yet
    const waiting = await settle(c, 'race');
    expect(waiting.complete).toBe(false);
    expect(waiting.blocked).toMatch(/1 question/);
    const race = await settle(c, 'race', [{ key: 'r_dotd', option: 'd2' }]);
    expect(race.complete).toBe(true);

    const { rows: [rq] } = await sql(`select status, correct_option_ids from questions where id = $1`, [c.q.r_podium]);
    expect(rq.status).toBe('settled');
    expect(rq.correct_option_ids).toEqual([c.o['r_podium:d2'], c.o['r_podium:d1'], c.o['r_podium:d3']]); // order kept
    const { rows: [wk] } = await sql('select status from weekends where id = $1', [c.weekendId]);
    expect(wk.status).toBe('settled');

    const { rows: board } = await as(ben, () => sql('select * from leaderboard($1, $2, $3)', [c.seasonId, c.weekendId, g.id]));
    const pts = Object.fromEntries(board.map((r) => [r.user_id, Number(r.points)]));
    expect(pts[ben]).toBeLessThan(pts[ana]); // Ben's wrong Push cost him
    expect(Number(board.find((r) => r.user_id === cal).exact_podiums)).toBe(1);
    expect(board[0].user_id).toBe(board.reduce((a, b) => (Number(a.points) >= Number(b.points) ? a : b)).user_id);
  });
});
