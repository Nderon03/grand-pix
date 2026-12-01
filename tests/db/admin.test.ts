import { as, card, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('admin tools', () => {
  it('only admins can answer queued questions or lock a section early', async () => {
    const player = await user('notadmin');
    const admin = await user('theadmin');
    await sql('update profiles set is_admin = true where id = $1', [admin]);
    const c = await card();
    await sql('update questions set needs_admin = true where id = $1', [c.q.r_dotd]);
    expect(await errorOf(as(player, () => sql('select admin_answer($1, $2)', [c.q.r_dotd, [c.o['r_dotd:d1']]])))).toMatch(/admins_only/);
    expect(await errorOf(as(admin, () => sql('select admin_answer($1, $2)', [c.q.r_dotd, [c.o['r_fastest:d1']]])))).toMatch(/invalid_option/);
    await as(admin, () => sql('select admin_answer($1, $2)', [c.q.r_dotd, [c.o['r_dotd:d1']]]));
    const { rows: [r] } = await sql(`select answer, is_admin from result_reports where question_id = $1`, [c.q.r_dotd]);
    expect(r).toEqual({ answer: [c.o['r_dotd:d1']], is_admin: true });
    expect((await sql('select needs_admin from questions where id = $1', [c.q.r_dotd])).rows[0].needs_admin).toBe(false);

    expect(await errorOf(as(player, () => sql('select admin_lock_now($1)', [c.session.race])))).toMatch(/admins_only/);
    await as(admin, () => sql('select admin_lock_now($1)', [c.session.race]));
    expect((await sql('select locks_at <= now() as locked from sessions where id = $1', [c.session.race])).rows[0].locked).toBe(true);
  });
});
