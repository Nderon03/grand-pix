import { ENTITIES, QUESTIONS } from '../bank';
import { lastCompleteSeason, matchEntity, verifyQuestion, type Get } from '../verify';

// A tiny slice of the history database, in Jolpica's shapes.
const D = (givenName: string, familyName: string, nationality = 'British') => ({ givenName, familyName, nationality });
const standings = (rows: [number, ReturnType<typeof D>, string][]) => ({
  MRData: { StandingsTable: { StandingsLists: rows.map(([season, Driver, constructorId]) => ({ season: String(season), DriverStandings: [{ Driver, Constructors: [{ constructorId }] }] })) } },
});
const get = (data: Record<string, unknown>): Get => async (path) => data[path] as never;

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
    const v = await verifyQuestion(brits, ENTITIES, get({ '/driverStandings/1.json': standings(all) }), 2025);
    expect(v).toMatchObject({ ok: true, missing: [], extra: [], unknown: [] });
  });

  it('a champion missing from the hand-checked list takes the question out of rotation', async () => {
    const old = { ...brits, answers: brits.answers.filter((a) => a !== 'norris') };
    const v = await verifyQuestion(old, ENTITIES, get({ '/driverStandings/1.json': standings(all) }), 2025);
    expect(v.ok).toBe(false);
    expect(v.missing).toEqual(['norris']);
  });

  it('a season still running has no champion yet; a clinched title waits as pending', async () => {
    const champs = QUESTIONS.find((q) => q.key === 'champions')!;
    const v = await verifyQuestion({ ...champs, answers: ['norris', 'antonelli'], pending: ['antonelli'] }, ENTITIES, get({ '/driverStandings/1.json': standings([[2025, D('Lando', 'Norris'), 'mclaren'], [2026, D('Kimi', 'Antonelli', 'Italian'), 'mercedes']]) }), 2025);
    expect(v).toMatchObject({ ok: true, nowConfirmed: [] });
    const later = await verifyQuestion({ ...champs, answers: ['norris', 'antonelli'], pending: ['antonelli'] }, ENTITIES, get({ '/driverStandings/1.json': standings([[2025, D('Lando', 'Norris'), 'mclaren'], [2026, D('Kimi', 'Antonelli', 'Italian'), 'mercedes']]) }), 2026);
    expect(later.nowConfirmed).toEqual(['antonelli']);
  });

  it('a wrong answer in the hand-checked list is caught', async () => {
    const wrong = { ...brits, answers: [...brits.answers, 'senna'] };
    const v = await verifyQuestion(wrong, ENTITIES, get({ '/driverStandings/1.json': standings(all) }), 2025);
    expect(v.extra).toEqual(['senna']);
  });

  it('no data at all is never "ok"', async () => {
    const v = await verifyQuestion(brits, ENTITIES, get({ '/driverStandings/1.json': {} }), 2025);
    expect(v.ok).toBe(false);
  });

  it('knows when a season is final', () => {
    expect(lastCompleteSeason(new Date('2026-12-01T00:00:00Z'), '2026-12-06T15:00:00Z')).toBe(2025);
    expect(lastCompleteSeason(new Date('2026-12-20T00:00:00Z'), '2026-12-06T15:00:00Z')).toBe(2026);
  });
});
