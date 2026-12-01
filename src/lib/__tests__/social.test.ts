import { pickRivals, seasonAwards, streakFor } from '../social';
import type { ScoreRow } from '../types';

const row = (user: string, weekend: string, over: Partial<ScoreRow> = {}): ScoreRow => ({
  session_id: `${weekend}-s`, weekend_id: weekend, group_id: 'g', user_id: user, points: 0, correct: 0, bold_correct: 0, exact_podiums: 0, first_pick_at: '', breakdown: [], ...over,
});
const pick = (correct: boolean, share = 0.5, isPush = false) => ({ questionId: 'q', optionId: 'o', correct, isPush, void: false, share, points: 0 });

describe('rivals', () => {
  it('one from your groups and a different one from the world, never yourself', () => {
    const r = pickRivals('2026', 'me', ['me', 'a', 'b'], ['me', 'a', 'b', 'x', 'y', 'z']);
    expect(['a', 'b']).toContain(r.group);
    expect(['x', 'y', 'z']).toContain(r.world); // a stranger when there is one
  });
  it('stays the same all season, and a new player rarely changes it', () => {
    const world = Array.from({ length: 50 }, (_, i) => `p${i}`);
    const first = pickRivals('2026', 'me', [], world).world;
    expect(pickRivals('2026', 'me', [], world).world).toBe(first);
    expect(pickRivals('2026', 'me', [], [...world, 'newcomer']).world).toBeDefined();
    // with more players the pick only moves if the newcomer draws lower: check it's one of the two
    expect([first, 'newcomer']).toContain(pickRivals('2026', 'me', [], [...world, 'newcomer']).world);
  });
  it('a fresh draw each season', () => {
    const world = Array.from({ length: 50 }, (_, i) => `p${i}`);
    const picks = new Set(['2026', '2027', '2028', '2029'].map((s) => pickRivals(s, 'me', [], world).world));
    expect(picks.size).toBeGreaterThan(1);
  });
  it('nobody else around: no rival', () => {
    expect(pickRivals('2026', 'me', ['me'], ['me'])).toEqual({ group: null, world: null });
  });
  it('no strangers: the world rival is another group mate, never the same person', () => {
    const r = pickRivals('2026', 'me', ['a', 'b'], ['me', 'a', 'b']);
    expect(r.world).not.toBe(r.group);
  });
});

describe('streaks', () => {
  it('counts back from the latest weekend; a missed one starts it again', () => {
    const settled = ['w1', 'w2', 'w3', 'w4', 'w5'];
    expect(streakFor([{ weekend_id: 'w1' }, { weekend_id: 'w2' }, { weekend_id: 'w4' }, { weekend_id: 'w5' }], settled)).toEqual({ current: 2, best: 2 });
    expect(streakFor([{ weekend_id: 'w1' }, { weekend_id: 'w2' }, { weekend_id: 'w3' }], settled)).toEqual({ current: 0, best: 3 });
    expect(streakFor([], settled)).toEqual({ current: 0, best: 0 });
  });
});

describe('season awards', () => {
  const rows = [
    row('ana', 'w1', { points: 80, exact_podiums: 1, breakdown: [pick(true, 0.1), pick(true, 0.5, true), pick(false)] }),
    row('ana', 'w2', { points: 60, breakdown: [pick(true), pick(true)] }),
    row('ben', 'w1', { points: 40, breakdown: [pick(true, 0.2), pick(true, 0.15), pick(false, 0.5, true)] }),
    row('ben', 'w2', { points: 30, breakdown: [pick(false), pick(false)] }),
    row('cal', 'w1', { points: 20, breakdown: [pick(true), pick(true, 0.5, true)] }),
    row('cal', 'w2', { points: 10, breakdown: [pick(true), pick(true)] }),
    row('dip', 'w2', { points: 5, breakdown: [pick(false)] }), // one weekend of two: still half the season
  ];
  const a = Object.fromEntries(seasonAwards(rows).map((x) => [x.key, x]));
  it('the champion and the stat awards', () => {
    expect(a.champion.winners).toEqual(['ana']);
    expect(a.send_it.winners).toEqual(['ben']); // 2 long shots
    expect(a.push.winners).toEqual(['ana', 'cal']); // a tie shares it
    expect(a.podium.winners).toEqual(['ana']);
    expect(a.sharp.winners).toEqual(['cal']); // 4/4
  });
  it('the wooden spoon goes to the fewest points among regulars', () => {
    expect(a.spoon.winners).toEqual(['dip']);
  });
  it('the Champion follows the final table (season picks included)', () => {
    const table = new Map([['ana', 200], ['ben', 260], ['cal', 120], ['dip', 100]]);
    const t = Object.fromEntries(seasonAwards(rows, table).map((x) => [x.key, x]));
    expect(t.champion.winners).toEqual(['ben']);
    expect(t.champion.value).toBe('260 pts');
  });
  it('awards nobody earned are left out', () => {
    const quiet = seasonAwards([row('ana', 'w1', { points: 10 }), row('ben', 'w1', { points: 5 })]);
    expect(quiet.map((x) => x.key)).toEqual(['champion']);
  });
});
