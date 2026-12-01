import { ENTITIES, QUESTIONS } from '../bank';
import { dueForCheck, lastCompleteSeason, matchEntity, verifyQuestion, type Get } from '../verify';

// A tiny slice of the history database, in Jolpica's shapes.
const D = (givenName: string, familyName: string, nationality = 'British') => ({ givenName, familyName, nationality });
/** Season-by-season standings, as Jolpica serves them: /{year}/driverStandings.json */
const standings = (rows: [number, ReturnType<typeof D>, string][]) =>
  Object.fromEntries(rows.map(([season, Driver, constructorId]) => [`/${season}/driverStandings.json`, { MRData: { StandingsTable: { StandingsLists: [{ season: String(season), DriverStandings: [{ position: '1', Driver, Constructors: [{ constructorId }] }] }] } } }]));
const get = (data: Record<string, unknown>): Get => async (path) => (data[path] ?? {}) as never;

describe('matching the database to the bank', () => {
  it('drivers by full name, teams through engine names, circuits by id', () => {
    expect(matchEntity('driver', 'Lando Norris', ENTITIES)?.id).toBe('norris');
    expect(matchEntity('driver', 'Kimi Räikkönen', ENTITIES)?.id).toBe('raikkonen');
    expect(matchEntity('team', 'Lotus-Climax', ENTITIES)?.id).toBe('lotus');
    expect(matchEntity('team', 'Brabham-Repco', ENTITIES)?.id).toBe('brabham_team');
    expect(matchEntity('team', 'Alpine F1 Team', ENTITIES)?.id).toBe('alpine');
    expect(matchEntity('team', 'Red Bull', ENTITIES)?.id).toBe('red_bull');
    expect(matchEntity('circuit', 'villeneuve', ENTITIES)?.id).toBe('montreal');
    expect(matchEntity('driver', 'Someone Unknown', ENTITIES)).toBeNull();
  });
});

describe('verifying a question', () => {
  const brits = QUESTIONS.find((q) => q.key === 'british_champions')!;
  const all = [
    [1958, D('Mike', 'Hawthorn'), 'ferrari'], [1962, D('Graham', 'Hill'), 'brm'], [1963, D('Jim', 'Clark'), 'lotus'], [1964, D('John', 'Surtees'), 'ferrari'],
    [1969, D('Jackie', 'Stewart'), 'matra'], [1976, D('James', 'Hunt'), 'mclaren'], [1992, D('Nigel', 'Mansell'), 'williams'], [1996, D('Damon', 'Hill'), 'williams'],
    [2008, D('Lewis', 'Hamilton'), 'mclaren'], [2009, D('Jenson', 'Button'), 'brawn'], [2025, D('Lando', 'Norris'), 'mclaren'],
    [2026, D('Kimi', 'Antonelli', 'Italian'), 'mercedes'],
  ] as [number, ReturnType<typeof D>, string][];

  it('agrees when both sources match — including Norris (2025)', async () => {
    const v = await verifyQuestion(brits, ENTITIES, get(standings(all)), 2025);
    expect(v).toMatchObject({ ok: true, missing: [], extra: [], unknown: [] });
  });

  it('a champion missing from the hand-checked list takes the question out of rotation', async () => {
    const old = { ...brits, answers: brits.answers.filter((a) => a !== 'norris') };
    const v = await verifyQuestion(old, ENTITIES, get(standings(all)), 2025);
    expect(v.ok).toBe(false);
    expect(v.missing).toEqual(['norris']);
  });

  it('a season still running has no champion yet; a clinched title waits as pending', async () => {
    const champs = QUESTIONS.find((q) => q.key === 'champions')!;
    const v = await verifyQuestion({ ...champs, answers: ['norris', 'antonelli'], pending: ['antonelli'] }, ENTITIES, get(standings([[2025, D('Lando', 'Norris'), 'mclaren'], [2026, D('Kimi', 'Antonelli', 'Italian'), 'mercedes']])), 2025);
    expect(v).toMatchObject({ ok: true, nowConfirmed: [] });
    const later = await verifyQuestion({ ...champs, answers: ['norris', 'antonelli'], pending: ['antonelli'] }, ENTITIES, get(standings([[2025, D('Lando', 'Norris'), 'mclaren'], [2026, D('Kimi', 'Antonelli', 'Italian'), 'mercedes']])), 2026);
    expect(later.nowConfirmed).toEqual(['antonelli']);
  });

  it('a wrong answer in the hand-checked list is caught', async () => {
    const wrong = { ...brits, answers: [...brits.answers, 'senna'] };
    const v = await verifyQuestion(wrong, ENTITIES, get(standings(all)), 2025);
    expect(v.extra).toEqual(['senna']);
  });

  it('no data at all is never "ok"', async () => {
    const v = await verifyQuestion(brits, ENTITIES, get({}), 2025);
    expect(v.ok).toBe(false);
  });

  it('season winners: P1 of every race, with or without the position filter', async () => {
    const race = (round: number, given: string, family: string, circuitId: string) => ({ season: '2024', round: String(round), Circuit: { circuitId }, Results: [{ position: '1', Driver: D(given, family), Constructor: { constructorId: 'x', name: 'X' } }, { position: '2', Driver: D('A', 'B'), Constructor: { name: 'Y' } }] });
    const q = QUESTIONS.find((x) => x.key === 'winners_2024')!;
    const data = { '/2024/results.json': { MRData: { RaceTable: { Races: [race(1, 'Max', 'Verstappen', 'bahrain'), race(2, 'Carlos', 'Sainz', 'albert_park'), race(3, 'Lando', 'Norris', 'miami'), race(4, 'Charles', 'Leclerc', 'monaco'), race(5, 'Lewis', 'Hamilton', 'silverstone'), race(6, 'George', 'Russell', 'red_bull_ring'), race(7, 'Oscar', 'Piastri', 'hungaroring')] } } } };
    // the filtered path is "rejected" here, so the checker falls back to the full results
    const v = await verifyQuestion(q, ENTITIES, async (p) => { if (p === '/2024/results/1.json') throw new Error('HTTP 400'); return (data as Record<string, unknown>)[p] as never; }, 2025);
    expect(v).toMatchObject({ ok: true, missing: [], extra: [] });
  });

  it('knows when a season is final', () => {
    expect(lastCompleteSeason(new Date('2026-12-01T00:00:00Z'), '2026-12-06T15:00:00Z')).toBe(2025);
    expect(lastCompleteSeason(new Date('2026-12-20T00:00:00Z'), '2026-12-06T15:00:00Z')).toBe(2026);
  });
});

describe('names the database shortens', () => {
  it('matches first + last name when the bank has a middle name, but never guesses between two drivers', () => {
    const noAlias = ENTITIES.map((e) => (e.id === 'fangio' ? { ...e, aliases: [] } : e));
    expect(matchEntity('driver', 'Juan Fangio', noAlias)?.id).toBe('fangio');
    const twins = [
      { id: 'a', kind: 'driver' as const, name: 'Juan Manuel Fangio', fame: 1, aliases: [] },
      { id: 'b', kind: 'driver' as const, name: 'Juan Pablo Fangio', fame: 1, aliases: [] },
    ];
    expect(matchEntity('driver', 'Juan Fangio', twins)).toBeNull();
    expect(matchEntity('driver', 'Fangio', noAlias)).toBeNull();
  });
});

describe('which questions get checked', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');
  const ago = (h: number) => new Date(now - h * 3_600_000).toISOString();
  it('never-checked first, then failed ones on every run, then anything a week old; passing recent ones wait', () => {
    const rows = [
      { key: 'fresh_ok', check: {}, active: true, verified_at: ago(1) },
      { key: 'old_ok', check: {}, active: true, verified_at: ago(24 * 7) },
      { key: 'failed', check: {}, active: false, verified_at: ago(1) },
      { key: 'new', check: {}, active: false, verified_at: null },
      { key: 'no_check', check: null, active: false, verified_at: null },
    ];
    expect(dueForCheck(rows, now).map((r) => r.key)).toEqual(['new', 'failed', 'old_ok']);
  });
});

