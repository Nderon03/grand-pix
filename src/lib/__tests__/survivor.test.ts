import { survivorState, usedDrivers, type SurvivorPick, type SurvivorWeekend } from '../survivor';

const NOW = Date.parse('2027-06-01T12:00:00Z');
const past = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const future = (d: number) => new Date(NOW + d * 86_400_000).toISOString();
const wk = (round: number, locksAt: string, result: SurvivorWeekend['result']): SurvivorWeekend => ({ id: `w${round}`, round, name: `R${round}`, locksAt, result });
const pick = (user: string, round: number, driver: string): SurvivorPick => ({ user_id: user, weekend_id: `w${round}`, driver_id: driver });

describe('survivor', () => {
  const weekends = [
    wk(1, past(30), ['max', 'lando', 'oscar']),
    wk(2, past(20), ['lando', 'charles', 'max']),
    wk(3, past(10), null), // raced, not settled yet
    wk(4, future(5), null),
  ];

  it('survive on the podium, out off it, out for missing a weekend; pending until settled', () => {
    const s = survivorState(weekends, [
      pick('a', 1, 'max'), pick('a', 2, 'lando'), pick('a', 3, 'oscar'),
      pick('b', 1, 'lewis'),
      pick('c', 1, 'lando'), // then no pick in round 2
    ], NOW);
    const by = (u: string) => s.players.find((p) => p.userId === u)!;
    expect(by('a')).toMatchObject({ alive: true, survived: 2 });
    expect(by('a').rounds.map((r) => r.outcome)).toEqual(['survived', 'survived', 'pending', 'pending']);
    expect(by('b')).toMatchObject({ alive: false, outRound: 1 });
    expect(by('c')).toMatchObject({ alive: false, outRound: 2 });
    expect(by('c').rounds[1].outcome).toBe('no_pick');
    expect(s.current?.id).toBe('w4');
    expect(s.winner).toBe('a');
    expect(s.players[0].userId).toBe('a');
  });

  it('if everyone left falls on the same weekend, they all stay in', () => {
    const s = survivorState([wk(1, past(9), ['max', 'lando', 'oscar']), wk(2, past(2), ['max', 'lando', 'oscar'])], [
      pick('a', 1, 'max'), pick('b', 1, 'lando'), pick('a', 2, 'lewis'), pick('b', 2, 'george'),
    ], NOW);
    expect(s.players.every((p) => p.alive)).toBe(true);
    expect(s.players[0].rounds[1].outcome).toBe('saved');
    expect(s.winner).toBeNull();
  });

  it('a voided race counts for nobody and hands the driver back', () => {
    const ws = [wk(1, past(9), 'void'), wk(2, past(2), ['max', 'lando', 'oscar'])];
    const picks = [pick('a', 1, 'max'), pick('a', 2, 'max'), pick('b', 2, 'lewis')];
    const s = survivorState(ws, picks, NOW);
    expect(s.players.find((p) => p.userId === 'a')!.rounds.map((r) => r.outcome)).toEqual(['void', 'survived']);
    expect(usedDrivers('a', ws, picks, 'w2').has('max')).toBe(false);
    expect(usedDrivers('a', ws, picks).has('max')).toBe(true);
  });

  it('entries close after four races have locked', () => {
    const ws = [1, 2, 3, 4].map((r) => wk(r, past(40 - r * 7), ['max', 'lando', 'oscar'])).concat(wk(5, future(3), null));
    const late = survivorState(ws, [pick('a', 1, 'max'), pick('z', 5, 'max')], NOW);
    expect(late.entriesOpen).toBe(false);
    expect(late.players.map((p) => p.userId)).toEqual(['a']);
    const early = survivorState(ws.slice(0, 2).concat(wk(3, future(2), null)), [pick('z', 3, 'max')], NOW);
    expect(early.entriesOpen).toBe(true);
    expect(early.players.map((p) => p.userId)).toEqual(['z']);
  });

  it('can start mid-season: the entry window counts from the first race anyone picked for', () => {
    const ws = [1, 2, 3, 4, 5, 6].map((r) => wk(r, past(60 - r * 7), ['max', 'lando', 'oscar'])).concat(wk(23, future(3), null));
    expect(survivorState(ws, [], NOW).entriesOpen).toBe(true);
    const s = survivorState(ws, [pick('a', 23, 'max')], NOW);
    expect(s.entriesOpen).toBe(true);
    expect(s.players.map((p) => p.userId)).toEqual(['a']);
    expect(s.players[0].rounds).toHaveLength(1);
  });
});

