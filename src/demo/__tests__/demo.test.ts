/** The demo: real F1 calendar and grid, made-up players, no invented results until simulated. */
import { ME, db, simulateWeekend } from '../store';
import { demoQuery, demoRpc } from '../server';

describe('demo data', () => {
  it('this weekend is the 2026 finale in Abu Dhabi, with the real 22-driver grid', () => {
    const w = db.weekends.find((x) => x.status === 'published')!;
    expect(w).toMatchObject({ round: 23, name: 'Abu Dhabi Grand Prix' });
    expect(db.weekend_entries.filter((e) => e.weekend_id === w.id)).toHaveLength(22);
    expect(new Set(db.weekend_entries.map((e) => e.team_id)).size).toBe(11);
  });
  it('invents no race results: nothing is settled until the weekend is simulated', () => {
    expect(db.sessions.filter((s) => s.status === 'settled')).toHaveLength(0);
    // the only scores are the made-up players' earlier game points, tied to no real session
    const real = new Set(db.sessions.map((s) => s.id));
    expect(db.scores.filter((r) => real.has(r.session_id as string))).toHaveLength(0);
    expect(db.scores.every((r) => String(r.session_id).startsWith('past-'))).toBe(true);
  });
  it('next season is listed (Bahrain opener) without a card yet', () => {
    const b = db.weekends.find((x) => x.name === 'Bahrain Grand Prix')!;
    expect(b).toMatchObject({ round: 1, sprint: true, status: 'draft' });
    expect(db.questions.filter((q) => q.weekend_id === b.id)).toHaveLength(0);
  });
  it('enforces one go at season picks', async () => {
    const q = db.season_questions.find((x) => db.season_picks.some((p) => p.user_id === ME && p.question_id === x.id))!;
    await expect(demoRpc('submit_season_pick', { p_question: q.id, p_option: 'x' })).rejects.toThrow(/season_pick_final/);
  });
  it('"Simulate the weekend" settles both sections with the real engine and labels it', async () => {
    simulateWeekend();
    const w = db.weekends.find((x) => x.name === 'Abu Dhabi Grand Prix')!;
    expect(w).toMatchObject({ status: 'settled', simulated: true });
    const url = new URL(`https://x.supabase.co/rest/v1/scores?select=*&weekend_id=eq.${w.id}&group_id=is.null`);
    const rows = (await demoQuery({ url, method: 'GET', headers: new Headers() })) as { user_id: string }[];
    expect(rows.some((r) => r.user_id === ME)).toBe(true);
  });
});
