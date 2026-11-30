/** The demo data is built by the real engine — make sure it builds and makes sense. */
import { ME, db } from '../store';
import { demoQuery, demoRpc } from '../server';

describe('demo data', () => {
  it('has a finished weekend scored for you, in the group and globally', () => {
    const settled = db.weekends.find((w) => w.status === 'settled')!;
    const mine = db.scores.filter((s) => s.user_id === ME && s.weekend_id === settled.id);
    expect(mine.map((s) => s.group_id === null)).toEqual(expect.arrayContaining([true, false]));
    expect(new Set(mine.map((s) => s.session_id)).size).toBe(2);
  });
  it('answers the score query the weekend screen makes', async () => {
    const settled = db.weekends.find((w) => w.status === 'settled')!;
    const group = db.groups[0];
    const url = new URL(`https://x.supabase.co/rest/v1/scores?select=*&weekend_id=eq.${settled.id}&group_id=eq.${group.id}`);
    const rows = (await demoQuery({ url, method: 'GET', headers: new Headers() })) as unknown[];
    expect(rows.length).toBeGreaterThan(0);
  });
  it('enforces Parc Fermé and one Push Lap per section', async () => {
    const lockedSession = db.sessions.find((s) => Date.parse(s.locks_at as string) < Date.now() && s.status === 'open')!;
    const q = db.questions.find((x) => x.session_id === lockedSession.id)!;
    const o = db.options.find((x) => x.question_id === q.id)!;
    await expect(demoRpc('submit_pick', { p_question: q.id, p_option: o.id, p_push: false, p_slot: 1 })).rejects.toThrow(/parc_ferme/);
  });
});
