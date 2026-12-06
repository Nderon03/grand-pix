/** OUTSIDE LINE against real Postgres: secret answers, one go per corner, rarity scoring, weekly table. */
import { as, db, errorOf, sql, user } from './helpers';

beforeAll(() => db.connect());
afterAll(() => db.end());

type Today = { day: string; corners: { corner: number; kind: string; prompt: string; final: boolean; mine: unknown }[] };
const today = (u: string) => as(u, async () => (await sql('select ol_today() as t')).rows[0].t as Today);
const submit = (u: string, corner: number, answer: string | null) => as(u, async () => (await sql('select ol_submit($1, $2) as r', [corner, answer])).rows[0].r);
const answersFor = async (corner: number) => (await sql(`select q.answers, q.kind from ol_days d join ol_questions q on q.id = d.question_id where d.day = ol_today_date() and d.corner = $1`, [corner])).rows[0];

describe('OUTSIDE LINE', () => {
  it('builds a five-corner lap: easy, easy, medium, medium, hard — and never sends the answers', async () => {
    const u = await user('ol1');
    const t = await today(u);
    expect(t.corners).toHaveLength(5);
    expect(t.corners.map((c) => c.final)).toEqual([false, false, false, false, true]);
    expect(JSON.stringify(t)).not.toMatch(/"answers"/);
    const { rows } = await sql(`select q.difficulty from ol_days d join ol_questions q on q.id = d.question_id where d.day = ol_today_date() order by corner`);
    expect(rows.map((r) => r.difficulty)).toEqual(['easy', 'easy', 'medium', 'medium', 'hard']);
    // players can't read the bank (only admins see it, for its check status)
    expect((await as(u, () => sql('select answers from ol_questions'))).rows).toHaveLength(0);
  });

  it('accepts typed names, surnames and accents; one go per corner', async () => {
    const u = await user('ol2');
    await today(u);
    const { answers } = await answersFor(1);
    const { rows: [e] } = await sql('select name from ol_entities where id = $1', [answers[0]]);
    const r = await submit(u, 1, e.name.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    expect(r.correct).toBe(true);
    expect(r.points).toBeGreaterThanOrEqual(10);
    expect(await errorOf(submit(u, 1, e.name))).toMatch(/already_answered/);
  });

  it('a wrong answer scores 0 and shows an example; a pass counts as an answer', async () => {
    const u = await user('ol3');
    await today(u);
    const r = await submit(u, 2, 'definitely not an answer');
    expect(r).toMatchObject({ correct: false, points: 0 });
    expect(r.example).toBeTruthy();
    const p = await submit(u, 3, null);
    expect(p.correct).toBe(false);
  });

  it('the rarer your answer, the more it scores; every accepted answer is shown after', async () => {
    const { answers } = await answersFor(4);
    const crowd: string[] = [];
    for (let i = 0; i < 6; i++) crowd.push(await user(`olc${i}`));
    for (const u of crowd) await submit(u, 4, answers[0]);
    const rare = await user('olrare');
    await submit(rare, 4, answers[answers.length - 1]);
    const { rows } = await sql(`select user_id, points from ol_scored(ol_today_date()) where corner = 4`);
    const pts = (uid: string) => rows.find((r) => r.user_id === uid).points;
    expect(pts(rare)).toBeGreaterThan(pts(crowd[0]));
    const all = await as(rare, async () => (await sql('select ol_all_answers(ol_today_date(), 4) as a')).rows[0].a);
    expect(all).toHaveLength(answers.length);
    expect(all[0].count).toBeGreaterThanOrEqual(6);
    const nope = await user('olnope');
    expect(await errorOf(as(nope, () => sql('select ol_all_answers(ol_today_date(), 4)')))).toMatch(/answer_first/);
  });

  it('questions out of rotation (the two sources disagree) never make the lap', async () => {
    await sql(`update ol_questions set active = false where key = 'champions'`);
    await sql(`delete from ol_answers where day = ol_today_date() + 1`);
    await sql(`delete from ol_days where day = ol_today_date() + 1`);
    await sql('select ol_ensure_day(ol_today_date() + 1)');
    const { rows } = await sql(`select q.key from ol_days d join ol_questions q on q.id = d.question_id where d.day = ol_today_date() + 1`);
    expect(rows.map((r) => r.key)).not.toContain('champions');
    await sql(`update ol_questions set active = true where key = 'champions'`);
  });

  it('a question with fewer than 8 answers never makes the lap, even when it is next in line', async () => {
    const day = 'ol_today_date() + 2';
    await sql(`delete from ol_answers where day = ${day}`);
    await sql(`delete from ol_days where day = ${day}`);
    const { rows: [short] } = await sql(`select id from ol_questions where active and difficulty = 'easy' and cardinality(answers) < 8 limit 1`);
    expect(short).toBeTruthy();
    await sql(`update ol_questions set last_used = ol_today_date() where active`);
    await sql(`update ol_questions set last_used = null where id = $1`, [short.id]); // first in the queue
    await sql(`select ol_ensure_day(${day})`);
    const { rows } = await sql(`select q.id, cardinality(q.answers) as n from ol_days d join ol_questions q on q.id = d.question_id where d.day = ${day}`);
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r.id)).not.toContain(short.id);
    for (const r of rows) expect(r.n).toBeGreaterThanOrEqual(8);
  });

  it('the Final Corner is worth double; the week table ranks your best days', async () => {
    const u = await user('ol5');
    const { answers } = await answersFor(5);
    const r = await submit(u, 5, answers[0]);
    expect(r.points % 2).toBe(0);
    const w = await as(u, async () => (await sql('select ol_week() as w')).rows[0].w);
    expect(w.me.total).toBeGreaterThan(0);
    expect(w.leaders.length).toBeGreaterThan(0);
    const res = await as(u, async () => (await sql('select ol_results() as r')).rows[0].r);
    expect(res).toMatchObject({ streak: 1, final: false });
  });
});

describe('the bank file', () => {
  it('loads with accents and curly quotes intact (it is plain ASCII, so pasting never garbles it)', async () => {
    const { rows: [q] } = await sql(`select prompt from ol_questions where key = 'british_champions'`);
    expect(q.prompt).toBe('Name a British World Drivers’ Champion.');
    const { rows: [e] } = await sql(`select name from ol_entities where id = 'raikkonen'`);
    expect(e.name).toBe('Kimi Räikkönen');
  });
});

describe('the big bank', () => {
  it('has 100+ questions in rotation, each with three or more answers', async () => {
    const { rows: [n] } = await sql(`select count(*)::int as n, min(cardinality(answers))::int as fewest from ol_questions where active`);
    expect(n.n).toBeGreaterThanOrEqual(100);
    expect(n.fewest).toBeGreaterThanOrEqual(3);
  });
});
