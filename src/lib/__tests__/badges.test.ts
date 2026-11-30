import { badgesFor } from '../badges';
import type { ScoreRow } from '../types';

const row = (over: Partial<ScoreRow> = {}): ScoreRow => ({
  session_id: 's', weekend_id: 'w', group_id: null, user_id: 'u', points: 0, correct: 0, bold_correct: 0, exact_podiums: 0, first_pick_at: '', breakdown: [], ...over,
});
const pick = (correct: boolean, share = 0.5, isPush = false) => ({ questionId: 'q', optionId: 'o', correct, isPush, void: false, share, points: 0 });

describe('badges', () => {
  it('start locked, with progress to the first tier', () => {
    const b = badgesFor([]);
    expect(b.every((x) => x.tier === null)).toBe(true);
    expect(b.find((x) => x.key === 'send_it')!.progress).toBe('0/1 long shots landed');
  });
  it('tier up as you go', () => {
    const rows = [row({ weekend_id: 'w1', exact_podiums: 3, breakdown: [pick(true, 0.1), pick(true, 0.2, true), pick(true), pick(true), pick(false, 0.1)] }), row({ weekend_id: 'w2' }), row({ weekend_id: 'w3' })];
    const b = Object.fromEntries(badgesFor(rows).map((x) => [x.key, x]));
    expect(b.send_it.tier).toBe('Bronze');
    expect(b.push.tier).toBe('Bronze');
    expect(b.podium.tier).toBe('Silver');
    expect(b.regular.tier).toBe('Bronze');
    expect(b.perfect.tier).toBeNull(); // one miss
  });
  it('void picks never count', () => {
    const b = badgesFor([row({ breakdown: [{ ...pick(true, 0.05), void: true }] })]);
    expect(b.find((x) => x.key === 'send_it')!.tier).toBeNull();
  });
});
