/** Live calls: picked in a short window after the race starts, hidden until it closes. */
import { as, card, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

const pick = (uid: string, q: string, o: string) => as(uid, () => sql('select submit_pick($1, $2)', [q, o]));
const startIn = (sessionId: string, mins: number) =>
  sql(`update sessions set scheduled_start = now() + make_interval(mins => $2), ends_at = now() + make_interval(mins => $2 + 120) where id = $1`, [sessionId, mins]);

describe('live calls', () => {
  it('open only in the first 10 minutes of the race; not part of confirming the race picks', async () => {
    const [u, v] = [await user('live1'), await user('live2')];
    const c = await card({ qualifying: -60, race: 60 });
    const q = c.q.r_live_lead_25;
    expect(await errorOf(pick(u, q, c.o['r_live_lead_25:d1']))).toMatch(/not_live_yet/);
    await startIn(c.session.race, -3); // lights out 3 minutes ago: the race section is locked
    expect(await errorOf(pick(u, c.q.r_fastest, c.o['r_fastest:d1']))).toMatch(/parc_ferme/);
    await pick(u, q, c.o['r_live_lead_25:d4']);
    await pick(v, q, c.o['r_live_lead_25:d2']);
    // friends can't see (and copy) live calls until the window closes
    expect((await as(v, () => sql('select user_id from picks where question_id = $1', [q]))).rows).toEqual([{ user_id: v }]);
    expect((await as(v, () => sql('select option_id from pick_split($1)', [c.session.race]))).rows.filter((r) => [c.o['r_live_lead_25:d4'], c.o['r_live_lead_25:d2']].includes(r.option_id))).toEqual([]);
    await startIn(c.session.race, -11);
    expect(await errorOf(pick(u, q, c.o['r_live_lead_25:d1']))).toMatch(/parc_ferme/);
    expect(await errorOf(as(u, () => sql('select clear_pick($1)', [q])))).toMatch(/parc_ferme/);
    expect((await as(v, () => sql('select user_id from picks where question_id = $1 order by user_id', [q]))).rows).toHaveLength(2);
  });

  it('confirming the race picks does not need the live call', async () => {
    const u = await user('live3');
    const c = await card({ qualifying: 60, race: 120 });
    const { rows } = await sql(`select id, key, picks_allowed from questions where session_id = $1 and live_length_min is null`, [c.session.race]);
    for (const q of rows) {
      const opts = (await sql('select id from options where question_id = $1 order by sort limit $2', [q.id, q.picks_allowed])).rows;
      for (const [i, o] of opts.entries()) await as(u, () => sql('select submit_pick($1, $2, false, $3)', [q.id, o.id, i + 1]));
    }
    expect(await errorOf(as(u, () => sql('select confirm_picks($1)', [c.session.race])))).toBeNull();
  });
});
