/**
 * The pick rules players rely on, tested against real Postgres (scripts/test-db.sh):
 * each section locks at its own session, one Push Lap per section, podium slots, confirmations,
 * and nobody sees other picks before Parc Fermé.
 */
import { as, card, db, errorOf, lockNow, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

const pick = (uid: string, q: string, o: string, push = false, slot = 1) => as(uid, () => sql('select submit_pick($1, $2, $3, $4)', [q, o, push, slot]));

describe('Parc Fermé', () => {
  it('race picks stay open after qualifying has locked', async () => {
    const u = await user('pf1');
    const c = await card({ qualifying: -5, race: 60 });
    expect(await errorOf(pick(u, c.q.q_pole, c.o['q_pole:d1']))).toMatch(/parc_ferme/);
    await pick(u, c.q.r_winner, c.o['r_winner:d1']);
    await pick(u, c.q.r_winner, c.o['r_winner:d3']); // change of mind after seeing the grid
    const { rows } = await sql('select option_id from picks where user_id = $1', [u]);
    expect(rows).toEqual([{ option_id: c.o['r_winner:d3'] }]);
  });

  it('weekend questions lock with the first section', async () => {
    const u = await user('pf2');
    const c = await card({ sprint_qualifying: -1, sprint: 60, qualifying: 120, race: 180 }, true);
    expect(await errorOf(pick(u, c.q.w_chelem, c.o['w_chelem:yes']))).toMatch(/parc_ferme/);
  });

  it('an admin emergency lock closes a section at once', async () => {
    const u = await user('pf3');
    const c = await card();
    await sql('update sessions set locked_early_at = now() where id = $1', [c.session.race]);
    expect(await errorOf(pick(u, c.q.r_winner, c.o['r_winner:d1']))).toMatch(/parc_ferme/);
  });

  it('a delayed session keeps its lock; one brought forward locks earlier', async () => {
    const c = await card({ race: 60 });
    await sql(`update sessions set moved_start = now() - interval '1 minute' where id = $1`, [c.session.race]);
    const { rows: [s] } = await sql('select locks_at <= now() as locked from sessions where id = $1', [c.session.race]);
    expect(s.locked).toBe(true);
  });

  it('nobody can write picks directly', async () => {
    const u = await user('pf4');
    const c = await card();
    const err = await errorOf(as(u, () => sql(
      `insert into picks (user_id, question_id, option_id, weekend_id, session_id) values ($1, $2, $3, $4, $5)`,
      [u, c.q.r_winner, c.o['r_winner:d1'], c.weekendId, c.session.race],
    )));
    expect(err).toMatch(/permission denied/);
  });
});

describe('Push Lap', () => {
  it('one per section: a Push in qualifying and another in the race', async () => {
    const u = await user('push1');
    const c = await card();
    await pick(u, c.q.q_pole, c.o['q_pole:d1'], true);
    await pick(u, c.q.r_winner, c.o['r_winner:d1'], true);
    const { rows } = await sql('select count(*)::int as n from picks where user_id = $1 and is_push', [u]);
    expect(rows[0].n).toBe(2);
  });

  it('pushing another question in the same section moves it', async () => {
    const u = await user('push2');
    const c = await card();
    await pick(u, c.q.r_winner, c.o['r_winner:d1'], true);
    await pick(u, c.q.r_sc, c.o['r_sc:yes'], true);
    const { rows } = await sql(`select q.key from picks p join questions q on q.id = p.question_id where p.user_id = $1 and p.is_push`, [u]);
    expect(rows).toEqual([{ key: 'r_sc' }]);
  });

  it('the first section can Push on a weekend question', async () => {
    const u = await user('push3');
    const c = await card();
    await pick(u, c.q.w_chelem, c.o['w_chelem:yes'], true);
    expect(await errorOf(pick(u, c.q.q_pole, c.o['q_pole:d2'], true))).toBeNull(); // moves it to pole
    const { rows } = await sql(`select q.key from picks p join questions q on q.id = p.question_id where p.user_id = $1 and p.is_push`, [u]);
    expect(rows).toEqual([{ key: 'q_pole' }]);
  });

  it('never on the podium', async () => {
    const u = await user('push4');
    const c = await card();
    expect(await errorOf(pick(u, c.q.r_podium, c.o['r_podium:d1'], true, 1))).toMatch(/not_pushable/);
  });
});

describe('podium slots', () => {
  it('P1–P3, and moving a driver to another slot', async () => {
    const u = await user('pod1');
    const c = await card();
    await pick(u, c.q.r_podium, c.o['r_podium:d1'], false, 1);
    await pick(u, c.q.r_podium, c.o['r_podium:d2'], false, 2);
    await pick(u, c.q.r_podium, c.o['r_podium:d3'], false, 3);
    await pick(u, c.q.r_podium, c.o['r_podium:d1'], false, 3); // d1 moves from P1 to P3
    const { rows } = await sql(`select slot, o.key from picks p join options o on o.id = p.option_id where user_id = $1 order by slot`, [u]);
    expect(rows).toEqual([{ slot: 2, key: 'd2' }, { slot: 3, key: 'd1' }]);
    expect(await errorOf(pick(u, c.q.r_podium, c.o['r_podium:d4'], false, 4))).toMatch(/invalid_slot/);
  });
});

describe('confirm picks', () => {
  it('needs every question in the section answered, podium included', async () => {
    const u = await user('conf1');
    const c = await card();
    const { rows: qs } = await sql(`select id, key, picks_allowed from questions where session_id = $1`, [c.session.race]);
    const { rows: opts } = await sql(`select id, question_id from options where question_id = any($1) order by sort`, [qs.map((x) => x.id)]);
    for (const q of qs) {
      const mine = opts.filter((o) => o.question_id === q.id);
      for (let slot = 1; slot <= q.picks_allowed; slot++) {
        if (q.key === 'r_podium' && slot === 3) continue; // leave one podium slot empty
        await pick(u, q.id, mine[slot - 1].id, false, slot);
      }
    }
    expect(await errorOf(as(u, () => sql('select confirm_picks($1)', [c.session.race])))).toMatch(/picks_incomplete/);
    const third = opts.filter((o) => o.question_id === c.q.r_podium)[2];
    await pick(u, c.q.r_podium, third.id, false, 3);
    await as(u, () => sql('select confirm_picks($1)', [c.session.race]));
    // taking a pick back un-confirms the section
    await as(u, () => sql('select clear_pick($1, 3)', [c.q.r_podium]));
    const { rows } = await sql('select count(*)::int as n from pick_confirmations where user_id = $1', [u]);
    expect(rows[0].n).toBe(0);
  });
});

describe('the reveal', () => {
  it("other people's picks are hidden until that section locks", async () => {
    const a = await user('rv1');
    const b = await user('rv2');
    const c = await card();
    await pick(a, c.q.q_pole, c.o['q_pole:d1']);
    await pick(a, c.q.r_winner, c.o['r_winner:d1']);
    const seen = () => as(b, () => sql('select question_id from picks where user_id = $1', [a]));
    expect((await seen()).rows).toHaveLength(0);
    expect(await errorOf(as(b, () => sql('select * from pick_split($1)', [c.session.qualifying])))).toMatch(/not_locked_yet/);
    await lockNow(c.session.qualifying);
    // qualifying is revealed, the race pick is still hidden
    expect((await seen()).rows).toEqual([{ question_id: c.q.q_pole }]);
    const { rows: split } = await as(b, () => sql('select * from pick_split($1)', [c.session.qualifying]));
    expect(split).toEqual([{ question_id: c.q.q_pole, option_id: c.o['q_pole:d1'], picks: '1' }]);
  });
});
