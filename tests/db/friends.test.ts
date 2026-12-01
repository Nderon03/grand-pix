import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

const mine = (u: string) => as(u, () => sql('select user_a, user_b, requested_by, status from friendships'));

describe('friends', () => {
  it('request, then they accept; both see it, nobody else does', async () => {
    const [a, b, c] = [await user('fa'), await user('fb'), await user('fc')];
    expect((await as(a, () => sql('select friend_request($1) as r', [b]))).rows[0].r).toBe('requested');
    expect((await as(a, () => sql('select friend_request($1) as r', [b]))).rows[0].r).toBe('requested'); // asking twice changes nothing
    expect((await mine(b)).rows).toEqual([expect.objectContaining({ requested_by: a, status: 'pending' })]);
    expect((await mine(c)).rows).toHaveLength(0);
    // only the person asked can accept
    await as(a, () => sql('select friend_respond($1, true)', [b]));
    expect((await mine(a)).rows[0].status).toBe('pending');
    await as(b, () => sql('select friend_respond($1, true)', [a]));
    expect((await mine(a)).rows[0].status).toBe('accepted');
  });

  it('asking someone who already asked you makes you friends', async () => {
    const [a, b] = [await user('fd'), await user('fe')];
    await as(a, () => sql('select friend_request($1)', [b]));
    expect((await as(b, () => sql('select friend_request($1) as r', [a]))).rows[0].r).toBe('friends');
  });

  it('decline, unfriend, and no writing rows directly', async () => {
    const [a, b] = [await user('ff'), await user('fg')];
    await as(a, () => sql('select friend_request($1)', [b]));
    await as(b, () => sql('select friend_respond($1, false)', [a]));
    expect((await mine(a)).rows).toHaveLength(0);
    await as(a, () => sql('select friend_request($1)', [b]));
    await as(b, () => sql('select friend_respond($1, true)', [a]));
    await as(a, () => sql('select friend_remove($1)', [b]));
    expect((await mine(b)).rows).toHaveLength(0);
    expect(await errorOf(as(a, () => sql(`insert into friendships (user_a, user_b, requested_by, status) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid), $1, 'accepted')`, [a, b])))).toMatch(/permission denied/);
    expect(await errorOf(as(a, () => sql('select friend_request($1)', [a])))).toMatch(/invalid_user/);
  });
});
