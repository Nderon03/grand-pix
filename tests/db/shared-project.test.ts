/** GRAND PIX sharing a Supabase project with another app (BOOKED IT) that lives in `public`. */
import { as, db, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

describe('sharing a project', () => {
  it('accounts from before GRAND PIX was installed got a profile (asked for a name on first visit)', async () => {
    const { rows } = await sql(`select name_set from grandpix.profiles where id = '11111111-1111-4111-8111-111111111111'`);
    expect(rows).toEqual([{ name_set: false }]);
  });

  it('a new sign-up gets a profile in both apps; each app only sees its own', async () => {
    const u = await user('both', { username: 'both_apps', display_name: 'Both' });
    expect((await sql('select count(*)::int as n from public.profiles where id = $1', [u])).rows[0].n).toBe(1);
    expect((await sql('select username from grandpix.profiles where id = $1', [u])).rows[0].username).toBe('both_apps');
  });

  it("GRAND PIX never gives players anything in the other app's schema", async () => {
    const u = await user('nosy');
    const res = await as(u, () => sql('select has_table_privilege(current_user, $1, $2) as can', ['public.profiles', 'select']));
    expect(res.rows[0].can).toBe(false);
  });

  it('ensure_profile repairs an account with no profile', async () => {
    const u = await user('repair');
    await sql('delete from grandpix.profiles where id = $1', [u]);
    await as(u, () => sql('select grandpix.ensure_profile()'));
    expect((await sql('select count(*)::int as n from grandpix.profiles where id = $1', [u])).rows[0].n).toBe(1);
  });
});
