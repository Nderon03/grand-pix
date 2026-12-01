import { as, card, db, errorOf, sql, user } from './helpers';
import { PROFILE_COLUMNS } from '../../src/lib/types';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('security', () => {
  it('new players get a username from sign-up', async () => {
    const u = await user('newbie', { username: 'Lights_Out', display_name: 'Sam' });
    const { rows: [p] } = await sql('select username, display_name, name_set from profiles where id = $1', [u]);
    expect(p).toMatchObject({ username: 'lights_out', display_name: 'Sam', name_set: true });
    const { rows: [a] } = await as(null, () => sql(`select username_available('LIGHTS_OUT') as ok`));
    expect(a.ok).toBe(false);
  });

  it("nobody can make themselves admin or write scores", async () => {
    const u = await user('sneaky');
    expect(await errorOf(as(u, () => sql('update profiles set is_admin = true where id = $1', [u])))).toMatch(/permission denied/);
    const c = await card();
    expect(await errorOf(as(u, () => sql(
      `insert into scores (session_id, weekend_id, user_id, points, correct, bold_correct, first_pick_at) values ($1, $2, $3, 999, 1, 1, now())`,
      [c.session.race, c.weekendId, u],
    )))).toMatch(/permission denied/);
    expect(await errorOf(as(u, () => sql(`select apply_settlement($1, '[]', '[]', null)`, [c.session.race])))).toMatch(/permission denied/);
  });

  it('your badge showcase: your own, up to three, badge names only', async () => {
    const u = await user('shower');
    const other = await user('victim');
    await as(u, () => sql(`update profiles set showcase = '{send_it,podium}' where id = $1`, [u]));
    expect((await sql('select showcase from profiles where id = $1', [u])).rows[0].showcase).toEqual(['send_it', 'podium']);
    expect(await errorOf(as(u, () => sql(`update profiles set showcase = '{a,b,c,d}' where id = $1`, [u])))).toMatch(/check constraint/);
    expect(await errorOf(as(u, () => sql(`update profiles set showcase = '{"<b>hi</b>"}' where id = $1`, [u])))).toMatch(/check constraint/);
    await as(u, () => sql(`update profiles set showcase = '{push}' where id = $1`, [other]));
    expect((await sql('select showcase from profiles where id = $1', [other])).rows[0].showcase).toEqual([]); // not yours: nothing changes
  });

  it('your driver card: your own, sane values only', async () => {
    const u = await user('carded');
    await as(u, () => sql(`update profiles set livery = 'gold_rush', helmet = 'star', car_number = 44, tagline = 'Box box', fav_driver = 'norris' where id = $1`, [u]));
    expect((await sql('select livery, car_number from profiles where id = $1', [u])).rows[0]).toEqual({ livery: 'gold_rush', car_number: 44 });
    expect(await errorOf(as(u, () => sql(`update profiles set car_number = 100 where id = $1`, [u])))).toMatch(/check constraint/);
    expect(await errorOf(as(u, () => sql(`update profiles set tagline = repeat('x', 41) where id = $1`, [u])))).toMatch(/check constraint/);
    expect(await errorOf(as(u, () => sql(`update profiles set livery = '<script>' where id = $1`, [u])))).toMatch(/check constraint/);
  });

  it('draft weekends are hidden; signed-out visitors see nothing', async () => {
    const u = await user('viewer');
    const c = await card();
    await sql(`update weekends set status = 'draft' where id = $1`, [c.weekendId]);
    expect((await as(u, () => sql('select id from questions where weekend_id = $1', [c.weekendId]))).rows).toHaveLength(0);
    expect(await errorOf(as(u, () => sql('select submit_pick($1, $2)', [c.q.r_fastest, c.o['r_fastest:d1']])))).toMatch(/question_not_found/);
    expect(await errorOf(as(null, () => sql('select * from weekends')))).toMatch(/permission denied/);
  });

  it('only admins see result reports', async () => {
    const u = await user('peek');
    const c = await card();
    await sql(`insert into result_reports (question_id, source, answer) values ($1, 'openf1', '"void"')`, [c.q.r_fastest]);
    expect((await as(u, () => sql('select * from result_reports'))).rows).toHaveLength(0);
  });

  it('push tokens are private, but the app\'s columns and push updates still work', async () => {
    const [a, b] = [await user('pusha'), await user('pushb')];
    await as(a, () => sql(`update profiles set push_token = 'ExponentPushToken[secret]' where id = $1`, [a]));
    expect(await errorOf(as(b, () => sql('select push_token from profiles where id = $1', [a])))).toMatch(/permission denied/);
    expect(await errorOf(as(b, () => sql('select * from profiles where id = $1', [a])))).toMatch(/permission denied/);
    const { rows: [p] } = await as(a, () => sql(`select ${PROFILE_COLUMNS} from profiles where id = $1`, [a]));
    expect(p.id).toBe(a);
    expect((await sql('select push_token from profiles where id = $1', [a])).rows[0].push_token).toBe('ExponentPushToken[secret]');
  });
});
