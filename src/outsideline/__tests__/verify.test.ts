import { ENTITIES, QUESTIONS } from '../bank';
import { computeRaw, dueForCheck, isLive, lastCompleteSeason, matchEntity, newEntity, verifyQuestion, yearOf, type Get } from '../verify';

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


describe('new checks', () => {
  const { computeRaw, isTeam } = require('../verify');
  const D2 = (driverId: string, givenName: string, familyName: string) => ({ driverId, givenName, familyName, nationality: 'British' });
  const race = (season: number, round: number, results: unknown[]) => ({ season: String(season), round: String(round), Results: results });

  it('a team includes its engine variants, but not a different team that shares a word', () => {
    expect(isTeam('brabham-repco', 'brabham')).toBe(true);
    expect(isTeam('lotus-climax', ['team_lotus', 'lotus'])).toBe(true);
    expect(isTeam('lotus_f1', ['team_lotus', 'lotus'])).toBe(false);
    expect(isTeam('cooper-ferrari', 'ferrari')).toBe(false);
  });

  it('teammates are drivers who RACED for the team that season (practice-only drivers never count)', async () => {
    const data: Record<string, unknown> = {
      '/drivers/hamilton/results.json': { MRData: { RaceTable: { Races: [race(2025, 1, [{ Constructor: { constructorId: 'ferrari' }, Driver: D2('hamilton', 'Lewis', 'Hamilton') }])] } } },
      '/2025/constructors/ferrari/results.json': { MRData: { RaceTable: { Races: [race(2025, 1, [{ Driver: D2('hamilton', 'Lewis', 'Hamilton') }, { Driver: D2('leclerc', 'Charles', 'Leclerc') }])] } } },
      // the database's driver list for the team also has a practice-only driver
      '/2025/constructors/ferrari/drivers.json': { MRData: { DriverTable: { Drivers: [D2('hamilton', 'Lewis', 'Hamilton'), D2('leclerc', 'Charles', 'Leclerc'), D2('fuoco', 'Antonio', 'Fuoco')] } } },
    };
    const r = await computeRaw({ t: 'teammates', driver: 'hamilton', to: 2025 }, get(data), 2025);
    expect(r.names).toEqual(['Charles Leclerc']);
  });

  it('raced for both teams: needs a race for each, not just a place on the list', async () => {
    const data: Record<string, unknown> = {
      '/constructors/ferrari/drivers.json': { MRData: { DriverTable: { Drivers: [D2('alonso', 'Fernando', 'Alonso'), D2('tester', 'Test', 'Driver')] } } },
      '/constructors/mclaren/drivers.json': { MRData: { DriverTable: { Drivers: [D2('alonso', 'Fernando', 'Alonso'), D2('tester', 'Test', 'Driver')] } } },
      '/drivers/alonso/constructors/ferrari/results.json': { MRData: { RaceTable: { Races: [race(2010, 1, [])] } } },
      '/drivers/alonso/constructors/mclaren/results.json': { MRData: { RaceTable: { Races: [race(2007, 1, [])] } } },
      '/drivers/tester/constructors/ferrari/results.json': { MRData: { RaceTable: { Races: [] } } },
      '/drivers/tester/constructors/mclaren/results.json': { MRData: { RaceTable: { Races: [race(2020, 1, [])] } } },
    };
    const r = await computeRaw({ t: 'both_teams', teams: ['ferrari', 'mclaren'] }, get(data), 2025);
    expect(r.names).toEqual(['Fernando Alonso']);
  });

  it('career totals respect the season cap and the never-won / never-champion filters', async () => {
    const win = (season: number, id: string, first: string, last: string) => race(season, 1, [{ position: '1', Driver: D2(id, first, last), Constructor: { constructorId: 'x', name: 'X' } }]);
    const pod = (season: number, p: number, id: string, first: string, last: string) => race(season, p, [{ position: String(p), Driver: D2(id, first, last), Constructor: { constructorId: 'x', name: 'X' } }]);
    const data: Record<string, unknown> = {
      '/results/1.json': { MRData: { RaceTable: { Races: [win(2020, 'a', 'Ann', 'A'), win(2021, 'a', 'Ann', 'A'), win(2026, 'b', 'Bob', 'B')] } } },
      '/results/2.json': { MRData: { RaceTable: { Races: [pod(2020, 2, 'b', 'Bob', 'B'), pod(2021, 2, 'b', 'Bob', 'B')] } } },
      '/results/3.json': { MRData: { RaceTable: { Races: [pod(2022, 3, 'b', 'Bob', 'B')] } } },
    };
    expect((await computeRaw({ t: 'career', stat: 'wins', min: 2, to: 2025 }, get(data), 2025)).names).toEqual(['Ann A']);
    expect((await computeRaw({ t: 'career', stat: 'podiums', min: 3, noWin: true, to: 2025 }, get(data), 2025)).names).toEqual(['Bob B']);
  });
});

describe('keeping the bank up to date by itself', () => {
  const race = (season: number, round: number, givenName: string, familyName: string) => ({ season: String(season), round: String(round), Circuit: { circuitId: 'x' }, Results: [{ position: '1', Driver: { driverId: familyName.toLowerCase(), givenName, familyName }, Constructor: { constructorId: 'mclaren', name: 'McLaren' } }] });
  const page = (rs: unknown[]) => ({ MRData: { RaceTable: { Races: rs } } });

  it('"this season" means the season after the last complete one', async () => {
    expect(yearOf('current', 2025)).toBe(2026);
    expect(yearOf(2012, 2025)).toBe(2012);
    expect(isLive({ t: 'season_winners', season: 'current' })).toBe(true);
    expect(isLive({ t: 'season_winners', season: 2025 })).toBe(false);
    const data = { '/2026/results/1.json': page([race(2026, 1, 'Lando', 'Norris'), race(2026, 2, 'George', 'Russell')]) };
    const raw = await computeRaw({ t: 'season_winners', season: 'current' }, get(data), 2025);
    expect(raw.names.sort()).toEqual(['George Russell', 'Lando Norris']);
  });

  it('a this-season question is re-checked daily, the rest weekly', () => {
    const now = Date.parse('2026-12-03T12:00:00Z');
    const at = (h: number) => new Date(now - h * 3_600_000).toISOString();
    const rows = [
      { key: 'live', active: true, verified_at: at(21), check: { t: 'season_winners', season: 'current' } },
      { key: 'old', active: true, verified_at: at(21), check: { t: 'season_winners', season: 2012 } },
    ];
    expect(dueForCheck(rows, now).map((r) => r.key)).toEqual(['live']);
  });

  it('never asks for seasons that have not happened, however far a question runs', async () => {
    const asked: string[] = [];
    const spy: Get = async (p) => { asked.push(p); return {} as never; };
    await computeRaw({ t: 'gp_winners', circuit: 'monaco', from: 2020, to: 9999, by: 'driver' }, spy, 2025);
    await computeRaw({ t: 'team_drivers', team: 'ferrari', from: 2020, to: 9999 }, spy, 2025);
    await computeRaw({ t: 'champions', from: 2020, to: 9999 }, spy, 2025);
    const years = asked.map((p) => Number(p.match(/^\/(\d{4})\//)?.[1] ?? 0)).filter(Boolean);
    expect(Math.max(...years)).toBe(2025);
  });

  it('new drivers, teams and circuits get a fresh id, tidy names and a town alias', () => {
    const d = newEntity('driver', 'Arvid Lindblad', ENTITIES, 2);
    expect(d).toMatchObject({ id: 'arvid_lindblad', kind: 'driver', name: 'Arvid Lindblad' });
    expect(matchEntity('driver', 'Arvid Lindblad', [...ENTITIES, d])?.id).toBe('arvid_lindblad');
    const t = newEntity('team', 'Cadillac F1 Team', ENTITIES, 2);
    expect(t).toMatchObject({ name: 'Cadillac', aliases: ['cadillac f1 team'] });
    const taken = newEntity('driver', 'Lando Norris', [...ENTITIES, { id: 'lando_norris', kind: 'driver', name: 'x', fame: 1 }], 2);
    expect(taken.id).toBe('lando_norris_2');
    const c = newEntity('circuit', 'newring', ENTITIES, 3, { circuitId: 'newring', circuitName: 'New Ring', Location: { locality: 'Newtown' } });
    expect(c).toMatchObject({ name: 'New Ring', jolpica: 'newring', aliases: ['newtown'] });
    expect(newEntity('circuit', 'x', ENTITIES, 3, { circuitName: 'X', Location: { locality: 'Monaco' } }).aliases).toEqual([]); // already a circuit's name
  });

  it('every bank question with a this-season check has a prompt without a year', () => {
    for (const q of QUESTIONS.filter((x) => isLive(x.check))) expect(q.prompt).not.toMatch(/\b20\d\d\b/);
    expect(QUESTIONS.filter((x) => isLive(x.check)).length).toBeGreaterThanOrEqual(4);
  });
});
