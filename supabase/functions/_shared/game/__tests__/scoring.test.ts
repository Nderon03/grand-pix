import { boldMultiplier, pushMultiplier, scoreCard, type ScoringPick, type ScoringQuestion } from '../scoring';

const LOCK = '2027-03-13T15:00:00Z';
const RACE_LOCK = '2027-03-14T15:00:00Z';
const t = (m: number) => new Date(Date.parse('2027-03-10T12:00:00Z') + m * 60_000).toISOString();
const opt = (id: string, points = 10, pushPenalty = 5) => ({ id, points, pushPenalty });

const pole: ScoringQuestion = { id: 'pole', section: 'qualifying', status: 'settled', correctOptionIds: ['a'], options: [opt('a', 15), opt('b', 15), opt('c', 15)], pushable: true, locksAt: LOCK };
const gap: ScoringQuestion = { id: 'gap', section: 'qualifying', status: 'settled', correctOptionIds: ['lt'], options: [opt('lt', 15, 15), opt('gt', 25)], pushable: true, locksAt: LOCK };
const winner: ScoringQuestion = { id: 'win', section: 'race', status: 'settled', correctOptionIds: ['a'], options: [opt('a'), opt('b'), opt('c')], pushable: true, locksAt: RACE_LOCK };
const podium: ScoringQuestion = {
  id: 'pod', section: 'race', status: 'settled', correctOptionIds: ['a', 'b', 'c'], options: [opt('a'), opt('b'), opt('c'), opt('d')],
  pushable: false, locksAt: RACE_LOCK, picks: 3, ordered: true, orderBonus: 30,
};
const P = (userId: string, questionId: string, optionId: string, extra: Partial<ScoringPick> = {}): ScoringPick => ({ userId, questionId, optionId, isPush: false, pickedAt: t(1), ...extra });

describe('multipliers', () => {
  it('Bold Call pays the odds, capped at ×3', () => {
    expect(boldMultiplier(1, false)).toBe(1);
    expect(boldMultiplier(0.5, false)).toBe(1.67);
    expect(boldMultiplier(0.05, false)).toBe(3);
  });
  it('Push Lap ×2 rising to ×3', () => {
    expect(pushMultiplier(0.8)).toBe(2);
    expect(pushMultiplier(0)).toBe(3);
  });
});

describe('Push Lap: one per section', () => {
  it('a player can Push in Qualifying AND in the Race', () => {
    const picks = [P('u1', 'pole', 'a', { isPush: true }), P('u1', 'win', 'a', { isPush: true })];
    const [u] = scoreCard({ questions: [pole, winner], allPicks: picks, members: null });
    expect(u.picks.filter((p) => p.isPush)).toHaveLength(2);
  });
  it('two Pushes in the same section: only the earliest counts', () => {
    const picks = [P('u1', 'pole', 'a', { isPush: true, pickedAt: t(5) }), P('u1', 'gap', 'lt', { isPush: true, pickedAt: t(2) })];
    const [u] = scoreCard({ questions: [pole, gap], allPicks: picks, members: null });
    expect(u.picks.find((p) => p.questionId === 'gap')!.isPush).toBe(true);
    expect(u.picks.find((p) => p.questionId === 'pole')!.isPush).toBe(false);
  });
  it('a wrong Push costs its penalty, never less than 5', () => {
    const q = { ...gap, correctOptionIds: ['gt'], options: [opt('lt', 15, 15), opt('gt', 25, 0)] };
    const [u] = scoreCard({ questions: [q], allPicks: [P('u1', 'gap', 'lt', { isPush: true })], members: null });
    expect(u.points).toBe(-15);
    const q2 = { ...gap, correctOptionIds: ['lt'] };
    const [v] = scoreCard({ questions: [{ ...q2, options: [opt('lt', 15, 15), opt('gt', 25, 0)] }], allPicks: [P('u2', 'gap', 'gt', { isPush: true })], members: null });
    expect(v.points).toBe(-5);
  });
  it('race picks can be changed after qualifying, right up to the race lock', () => {
    const picks = [P('u1', 'win', 'b', { pickedAt: t(1) }), P('u1', 'win', 'a', { pickedAt: new Date(Date.parse(LOCK) + 3_600_000).toISOString() })];
    const [u] = scoreCard({ questions: [winner], allPicks: picks, members: null });
    expect(u.correct).toBe(1);
  });
  it('picks after Parc Fermé never count', () => {
    const late = new Date(Date.parse(RACE_LOCK) + 1000).toISOString();
    const res = scoreCard({ questions: [winner], allPicks: [P('u1', 'win', 'a', { pickedAt: late })], members: null });
    expect(res).toHaveLength(0);
  });
});

describe('podium', () => {
  it('points per driver on the podium, plus the exact-order bonus', () => {
    const exact = ['a', 'b', 'c'].map((o, i) => P('u1', 'pod', o, { slot: i + 1 }));
    const swapped = ['b', 'a', 'd'].map((o, i) => P('u2', 'pod', o, { slot: i + 1 }));
    const res = scoreCard({ questions: [podium], allPicks: [...exact, ...swapped], members: null });
    const u1 = res.find((r) => r.userId === 'u1')!;
    const u2 = res.find((r) => r.userId === 'u2')!;
    expect(u1.correct).toBe(3);
    expect(u1.exactPodiums).toBe(1);
    expect(u2.correct).toBe(2);
    expect(u2.exactPodiums).toBe(0);
    expect(u1.points).toBeGreaterThan(u2.points + 30 - 1);
  });
  it('right driver in the right place scores the right-place bonus; wrong place does not', () => {
    const q = { ...podium, slotBonus: 10 };
    // everyone picks the same, so no Bold Call boost: u1 has P1 right, P2/P3 swapped
    const picks = ['u1', 'u2', 'u3', 'u4'].flatMap((u) => ['a', 'c', 'b'].map((o, i) => P(u, 'pod', o, { slot: i + 1 })));
    const res = scoreCard({ questions: [q], allPicks: picks, members: null });
    const u1 = res.find((r) => r.userId === 'u1')!;
    const bySlot = (s: number) => u1.picks.find((p) => p.slot === s)!;
    expect([bySlot(1).points, bySlot(1).slotBonus]).toEqual([20, 10]); // right place
    expect([bySlot(2).points, bySlot(2).slotBonus]).toEqual([10, 0]); // on the podium, wrong place
    expect([bySlot(3).points, bySlot(3).slotBonus]).toEqual([10, 0]);
    expect(u1.points).toBe(40);
    // all three exact: 3 x 20 + the 30 exact-order bonus
    const exact = scoreCard({ questions: [q], allPicks: ['a', 'b', 'c'].map((o, i) => P('u9', 'pod', o, { slot: i + 1 })), members: null })[0];
    expect(exact.points).toBe(3 * 20 + 30);
  });
  it('older cards (no right-place bonus) score as before', () => {
    const picks = ['a', 'c', 'b'].map((o, i) => P('u1', 'pod', o, { slot: i + 1 }));
    const [a] = scoreCard({ questions: [podium], allPicks: picks, members: null });
    expect(a.picks.every((p) => !p.slotBonus)).toBe(true);
  });
  it('never more than 3 drivers, and the same driver only once', () => {
    const picks = ['a', 'a', 'b', 'c'].map((o, i) => P('u1', 'pod', o, { slot: Math.min(3, i + 1), pickedAt: t(i) }));
    const [u] = scoreCard({ questions: [podium], allPicks: picks, members: null });
    expect(u.picks.length).toBeLessThanOrEqual(3);
    expect(new Set(u.picks.map((p) => p.optionId)).size).toBe(u.picks.length);
  });
  it('a Push Lap can never go on the podium', () => {
    const [u] = scoreCard({ questions: [podium], allPicks: [P('u1', 'pod', 'a', { slot: 1, isPush: true })], members: null });
    expect(u.picks[0].isPush).toBe(false);
  });
});

describe('void', () => {
  it('a void question scores 0 and refunds the Push', () => {
    const [u] = scoreCard({ questions: [{ ...winner, status: 'void', correctOptionIds: [] }], allPicks: [P('u1', 'win', 'b', { isPush: true })], members: null });
    expect(u.points).toBe(0);
  });
  it("a pick on a driver who wasn't in the session is void for that player only", () => {
    const q = { ...winner, voidOptionIds: ['c'] };
    const res = scoreCard({ questions: [q], allPicks: [P('u1', 'win', 'c', { isPush: true }), P('u2', 'win', 'a')], members: null });
    expect(res.find((r) => r.userId === 'u1')!.points).toBe(0);
    expect(res.find((r) => r.userId === 'u2')!.points).toBeGreaterThan(0);
  });
});

describe('groups', () => {
  it('the sole correct caller in a group of 4+ gets ×3; the cap holds at ×5', () => {
    const members = ['u1', 'u2', 'u3', 'u4'].map((userId) => ({ userId, joinedAt: t(0) }));
    const picks = [P('u1', 'win', 'a', { isPush: true }), P('u2', 'win', 'b'), P('u3', 'win', 'b'), P('u4', 'win', 'c')];
    const res = scoreCard({ questions: [winner], allPicks: picks, members });
    const u1 = res[0];
    expect(u1.userId).toBe('u1');
    expect(u1.points).toBe(50); // 10 × min(5, 3 × 2.5)
  });
});
