/** Pre-season picks: made once, never changed, hidden until the first race, locked after it. */
import { buildSeasonQuestions } from '../../supabase/functions/_shared/game/templates';
import { drivers, teams } from '../../supabase/functions/_shared/game/__tests__/fixtures';
import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

async function seasonPicks(locksInMinutes: number) {
  for (const t of teams) await sql('insert into teams (id, name) values ($1, $2) on conflict do nothing', [t.id, t.name]);
  for (const d of drivers) await sql('insert into drivers (id, name) values ($1, $2) on conflict do nothing', [d.id, d.name]);
  const year = 2090 + Math.floor(Math.random() * 9);
  const { rows: [s] } = await sql(
    `insert into seasons (year, name, starts_at, ends_at) values ($1::int, $1::text, make_date($1::int, 1, 1), make_date($1::int + 1, 1, 1))
     on conflict (year) do update set name = excluded.name returning id`,
    [year],
  );
  await sql('delete from season_questions where season_id = $1', [s.id]);
  const ids: Record<string, string> = {};
  for (const [i, def] of buildSeasonQuestions(drivers, teams).entries()) {
    const { rows: [q] } = await sql(
      `insert into season_questions (season_id, key, kind, prompt, sort, opens_at, locks_at) values ($1, $2, $3, $4, $5, now() - interval '30 days', now() + make_interval(mins => $6)) returning id`,
      [s.id, def.key, def.kind, def.prompt, i, locksInMinutes],
    );
    ids[def.key] = q.id;
    for (const [j, o] of def.options.entries()) {
      const { rows: [or] } = await sql(`insert into season_options (question_id, key, label, points, sort) values ($1, $2, $3, $4, $5) returning id`, [q.id, o.key, o.label, o.points, j]);
      ids[`${def.key}:${o.key}`] = or.id;
    }
  }
  return { seasonId: s.id as string, ids };
}

const pick = (u: string, q: string, o: string) => as(u, () => sql('select submit_season_pick($1, $2)', [q, o]));

describe('season picks', () => {
  it("can be made once and never changed", async () => {
    const u = await user('wdc1');
    const { ids } = await seasonPicks(60 * 24);
    await pick(u, ids.wdc, ids['wdc:d1']);
    expect(await errorOf(pick(u, ids.wdc, ids['wdc:d2']))).toMatch(/season_pick_final/);
    expect(await errorOf(as(u, () => sql('delete from season_picks where user_id = $1', [u])))).toMatch(/permission denied/);
    const { rows } = await sql('select option_id from season_picks where user_id = $1', [u]);
    expect(rows).toEqual([{ option_id: ids['wdc:d1'] }]);
  });

  it('are hidden from others until the first race, then the split is shown', async () => {
    const a = await user('wdc2');
    const b = await user('wdc3');
    const { ids } = await seasonPicks(60);
    await pick(a, ids.wcc, ids['wcc:t3']);
    expect((await as(b, () => sql('select * from season_picks where user_id = $1', [a]))).rows).toHaveLength(0);
    expect(await errorOf(as(b, () => sql('select * from season_pick_split($1)', [ids.wcc])))).toMatch(/not_locked_yet/);
    await sql(`update season_questions set locks_at = clock_timestamp() where id = $1`, [ids.wcc]);
    expect((await as(b, () => sql('select * from season_picks where user_id = $1', [a]))).rows).toHaveLength(1);
    const { rows } = await as(b, () => sql('select * from season_pick_split($1)', [ids.wcc]));
    expect(rows).toEqual([{ option_id: ids['wcc:t3'], picks: '1' }]);
  });

  it('close at the first race', async () => {
    const u = await user('wdc4');
    const { ids } = await seasonPicks(-1);
    expect(await errorOf(pick(u, ids.wdc, ids['wdc:d1']))).toMatch(/parc_ferme/);
  });

  it('count towards the season table once settled', async () => {
    const u = await user('wdc5');
    const { seasonId } = await seasonPicks(-1);
    await db.query('begin');
    await db.query('set local role service_role');
    await sql(`select apply_season_settlement($1, '[]', $2, null)`, [seasonId, JSON.stringify([{ user_id: u, points: 75, correct: 1, first_pick_at: new Date().toISOString() }])]);
    await db.query('commit');
    const { rows } = await as(u, () => sql('select user_id, points from leaderboard($1)', [seasonId]));
    expect(rows).toEqual([{ user_id: u, points: '75' }]);
  });
});
