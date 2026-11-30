import { standings } from '../standings';
import type { ScoreRow } from '../types';

const row = (user_id: string, session_id: string, points: number, extra: Partial<ScoreRow> = {}): ScoreRow => ({
  session_id, weekend_id: 'w1', group_id: null, user_id, points, correct: 1, bold_correct: 0, exact_podiums: 0, first_pick_at: '2027-03-10T10:00:00Z', breakdown: [], ...extra,
});
const names = new Map([['a', { display_name: 'Ana', username: 'ana' }], ['b', { display_name: 'Ben', username: 'ben' }]]);

describe('standings', () => {
  it('adds up sessions and orders by points', () => {
    const t = standings([row('a', 'q', 10), row('a', 'r', 30), row('b', 'q', 25)], new Set(), names);
    expect(t.map((r) => [r.display_name, r.points])).toEqual([['Ana', 40], ['Ben', 25]]);
  });
  it('Spoiler Shield: sessions you have not revealed are left out entirely', () => {
    const t = standings([row('a', 'q', 10), row('a', 'r', 30), row('b', 'q', 25), row('b', 'r', 0)], new Set(['r']), names);
    expect(t.map((r) => [r.display_name, r.points])).toEqual([['Ben', 25], ['Ana', 10]]);
  });
  it('ties go to more correct picks, then bolder ones, then who picked first', () => {
    const t = standings([row('a', 'q', 10, { correct: 1 }), row('b', 'q', 10, { correct: 2 })], new Set(), names);
    expect(t[0].display_name).toBe('Ben');
  });
  it('season picks count once settled', () => {
    const t = standings([row('a', 'q', 10)], new Set(), names, [{ user_id: 'b', points: 50, correct: 1, bold_correct: 0, first_pick_at: '2027-01-01T00:00:00Z' }]);
    expect(t[0]).toMatchObject({ display_name: 'Ben', points: 50, weekends: 0 });
  });
});
