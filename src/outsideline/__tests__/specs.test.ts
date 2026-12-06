/** The rules every Outside Line question is built from. */
import { SPECS } from '../specs';

describe('question rules', () => {
  it('every key is unique and every question has a check the autopilot can run', () => {
    const keys = SPECS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of SPECS) {
      expect(s.key).toMatch(/^[a-z0-9_]+$/);
      expect(['easy', 'medium', 'hard']).toContain(s.difficulty);
      expect(s.check).toBeTruthy();
      expect(s.prompt).toMatch(/^Name (an?|one) .+\.$/);
    }
  });

  it('keeps each difficulty well stocked, so repeats are rare (a lap uses 2 easy, 2 medium, 1 hard a day)', () => {
    const n = (d: string) => SPECS.filter((s) => s.difficulty === d).length;
    expect(n('easy')).toBeGreaterThanOrEqual(30);
    expect(n('medium')).toBeGreaterThanOrEqual(60);
    expect(n('hard')).toBeGreaterThanOrEqual(80);
  });

  it('never brings back a retired narrow question (e.g. "Name a team Hamilton has raced for")', () => {
    const keys = new Set(SPECS.map((s) => s.key));
    for (const k of ['hamilton_teams', 'alonso_teams', 'red_bull_champions', 'williams_and_mercedes', 'winners_2025']) expect(keys.has(k)).toBe(false);
  });
});
