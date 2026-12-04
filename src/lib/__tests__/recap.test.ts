import { recapNumbers } from '@/lib/recap';

const b = (correct: boolean, share: number, v = false) => ({ questionId: 'q', optionId: 'o', correct, isPush: false, void: v, share, points: 0 }) as never;

describe('recapNumbers', () => {
  it('adds up the season (global rows only) and finds the best bits', () => {
    const r = recapNumbers([
      { weekend_id: 'w1', group_id: null, points: 30, exact_podiums: 1, breakdown: [b(true, 0.5), b(true, 0.2), b(false, 0.3)] },
      { weekend_id: 'w1', group_id: null, points: 10, exact_podiums: 0, breakdown: [b(true, 0.08), b(false, 0.1, true)] },
      { weekend_id: 'w2', group_id: null, points: 25, exact_podiums: 0, breakdown: [b(false, 0.6)] },
      { weekend_id: 'w2', group_id: 'g', points: 99, exact_podiums: 3, breakdown: [b(true, 0.01)] },
    ]);
    expect(r.points).toBe(65);
    expect(r.weekends).toBe(2);
    expect(r.hitRate).toBeCloseTo(3 / 5);
    expect(r.sendIts).toBe(2);
    expect(r.exactPodiums).toBe(1);
    expect(r.bestWeekend).toEqual({ id: 'w1', points: 40 });
    expect(r.boldest).toEqual({ weekend: 'w1', share: 0.08 });
  });
  it('copes with nothing yet', () => {
    expect(recapNumbers([])).toMatchObject({ points: 0, weekends: 0, hitRate: 0, bestWeekend: null, boldest: null });
  });
});
