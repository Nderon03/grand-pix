/** SURVIVOR picks: the lock, the entry list, no driver twice a season, and who can see what. */
import { as, card, db, errorOf, lockNow, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

const entrants = async (weekendId: string) => (await sql('select driver_id from weekend_entries where weekend_id = $1 order by driver_id', [weekendId])).rows.map((r) => r.driver_id as string);
const pick = (u: string, w: string, d: string) => as(u, () => sql('select survivor_pick($1, $2)', [w, d]));
const visible = (u: string, w: string) => as(u, () => sql('select user_id, driver_id from survivor_picks where weekend_id = $1', [w])).then((r) => r.rows);

describe('survivor', () => {
  it('pick and change your pick until lights out, then it locks', async () => {
    const u = await user('sv1');
    const c = await card();
    const [d1, d2] = await entrants(c.weekendId);
    await pick(u, c.weekendId, d1);
    await pick(u, c.weekendId, d2);
    expect((await visible(u, c.weekendId)).map((r) => r.driver_id)).toEqual([d2]);
    await lockNow(c.session.race);
    expect(await errorOf(pick(u, c.weekendId, d1))).toMatch(/picks_locked/);
  });

  it('only drivers on the entry list', async () => {
    const u = await user('sv2');
    const c = await card();
    await sql(`insert into drivers (id, name) values ('not_entered', 'Not Entered') on conflict do nothing`);
    expect(await errorOf(pick(u, c.weekendId, 'not_entered'))).toMatch(/driver_not_entered/);
  });

  it('no driver twice in a season, unless that race was cancelled or its podium voided', async () => {
    const u = await user('sv3');
    const a = await card();
    const b = await card();
    expect(b.seasonId).toBe(a.seasonId);
    const [d1] = await entrants(a.weekendId);
    await pick(u, a.weekendId, d1);
    expect(await errorOf(pick(u, b.weekendId, d1))).toMatch(/driver_used/);
    await sql(`update questions set status = 'void' where id = $1`, [a.q.r_podium]);
    await pick(u, b.weekendId, d1);
  });

  it('others see your pick only once the race has locked; nobody writes the table directly', async () => {
    const [u, other] = [await user('sv4'), await user('sv5')];
    const c = await card();
    const [d1] = await entrants(c.weekendId);
    await pick(u, c.weekendId, d1);
    expect(await visible(other, c.weekendId)).toHaveLength(0);
    await lockNow(c.session.race);
    expect((await visible(other, c.weekendId)).map((r) => r.user_id)).toContain(u);
    expect(await errorOf(as(u, () => sql(`update survivor_picks set driver_id = $2 where user_id = $1`, [u, d1])))).toMatch(/permission denied/);
  });
});
