import { as, card, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('groups', () => {
  it('create, join by code, see progress (not picks) before the lock', async () => {
    const host = await user('g1');
    const friend = await user('g2');
    const { rows: [g] } = await as(host, () => sql(`select * from create_group('Pit Wall')`));
    expect(g.invite_code).toMatch(/^[A-Z2-9]{6}$/);
    const { rows: [preview] } = await as(friend, () => sql('select * from group_preview($1)', [g.invite_code.toLowerCase()]));
    expect(preview).toMatchObject({ name: 'Pit Wall', members: '1' });
    await as(friend, () => sql('select join_group($1)', [g.invite_code]));
    const c = await card();
    await as(friend, () => sql('select submit_pick($1, $2, true)', [c.q.r_fastest, c.o['r_fastest:d1']]));
    const { rows } = await as(host, () => sql('select * from group_pick_progress($1, $2) order by picks desc', [g.id, c.session.race]));
    expect(rows[0]).toMatchObject({ user_id: friend, picks: 1, has_push: true, confirmed: false });
  });

  it('host tools are host-only; a leaving host hands over the group', async () => {
    const host = await user('g3');
    const m = await user('g4');
    const { rows: [g] } = await as(host, () => sql(`select * from create_group('Undercutters')`));
    await as(m, () => sql('select join_group($1)', [g.invite_code]));
    expect(await errorOf(as(m, () => sql(`select rename_group($1, 'Mine now')`, [g.id])))).toMatch(/host_only/);
    await as(host, () => sql('select leave_group($1)', [g.id]));
    await as(m, () => sql(`select rename_group($1, 'Mine now')`, [g.id]));
    const { rows } = await sql('select name from groups where id = $1', [g.id]);
    expect(rows[0].name).toBe('Mine now');
  });

  it("outsiders can't see a group or its progress", async () => {
    const host = await user('g5');
    const outsider = await user('g6');
    const { rows: [g] } = await as(host, () => sql(`select * from create_group('Private')`));
    const { rows } = await as(outsider, () => sql('select * from groups where id = $1', [g.id]));
    expect(rows).toHaveLength(0);
    const c = await card();
    expect(await errorOf(as(outsider, () => sql('select * from group_pick_progress($1, $2)', [g.id, c.session.race])))).toMatch(/not_a_member/);
  });
});
