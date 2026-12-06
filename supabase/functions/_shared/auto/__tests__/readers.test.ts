import { lapLeaders } from '../openf1';
import { parseLapLeader } from '../jolpica';
import { parseChampion, parseConstructors, parseDrivers, parseQualifying, parseRaceResults, parseSchedule, statusOf, timeMs, distinctWinners } from '../jolpica';
import { driverMap, sessionData, sectionOf } from '../openf1';
import { answerFor, sourceCovers } from '../../game/rules';
import { buildWeekendCard } from '../../game/templates';
import { weekend } from '../../game/__tests__/fixtures';

// Shapes as the Ergast-compatible API returns them (trimmed).
const schedule = { MRData: { RaceTable: { Races: [
  { season: '2027', round: '1', raceName: 'Bahrain Grand Prix', Circuit: { circuitName: 'Bahrain International Circuit' }, date: '2027-03-14', time: '15:00:00Z',
    Qualifying: { date: '2027-03-13', time: '16:00:00Z' }, Sprint: { date: '2027-03-13', time: '11:00:00Z' }, SprintQualifying: { date: '2027-03-12', time: '15:30:00Z' }, FirstPractice: { date: '2027-03-12', time: '11:30:00Z' } },
  { season: '2027', round: '2', raceName: 'Saudi Arabian Grand Prix', Circuit: { circuitName: 'Jeddah Corniche Circuit' }, date: '2027-03-21', time: '17:00:00Z',
    Qualifying: { date: '2027-03-20', time: '17:00:00Z' } },
] } } };

describe('Jolpica', () => {
  it('reads the calendar: sessions in order, practice ignored, sprint weekends spotted', () => {
    const [r1, r2] = parseSchedule(schedule);
    expect(r1).toMatchObject({ round: 1, name: 'Bahrain Grand Prix', sprint: true });
    expect(r1.sessions.map((s) => s.kind)).toEqual(['sprint_qualifying', 'sprint', 'qualifying', 'race']);
    expect(r1.sessions[3]).toMatchObject({ start: '2027-03-14T15:00:00.000Z', end: '2027-03-14T17:00:00.000Z' });
    expect(r2.sprint).toBe(false);
    expect(r2.sessions.map((s) => s.kind)).toEqual(['qualifying', 'race']);
  });

  it('times and statuses', () => {
    expect(timeMs('1:32.456')).toBe(92_456);
    expect(timeMs('59.9')).toBe(59_900);
    expect(timeMs('')).toBeNull();
    expect(statusOf({ positionText: '3', status: 'Finished' })).toBe('finished');
    expect(statusOf({ positionText: '12', status: '+1 Lap' })).toBe('finished');
    expect(statusOf({ positionText: 'R', status: 'Engine' })).toBe('dnf');
    expect(statusOf({ positionText: 'D', status: 'Disqualified' })).toBe('dsq');
    expect(statusOf({ positionText: 'W', status: 'Did not start' })).toBe('dns');
  });

  it('race results feed the rules: winner, grid, fastest lap, retirements', () => {
    const json = { MRData: { RaceTable: { Races: [{ Results: [
      { position: '1', positionText: '1', Driver: { driverId: 'd2' }, grid: '3', laps: '57', status: 'Finished', FastestLap: { rank: '2', Time: { time: '1:33.100' } } },
      { position: '2', positionText: '2', Driver: { driverId: 'd1' }, grid: '1', laps: '57', status: 'Finished', FastestLap: { rank: '1', Time: { time: '1:32.900' } } },
      { position: '3', positionText: 'R', Driver: { driverId: 'd3' }, grid: '2', laps: '12', status: 'Gearbox' },
    ] }] } } };
    const rows = parseRaceResults(json)!;
    expect(rows[2]).toMatchObject({ status: 'dnf', retiredLap: 13 });
    const card = buildWeekendCard(weekend());
    const q = (k: string) => card.find((x) => x.kind === k && x.section === 'race')!;
    const data = { race: { classification: rows } };
    expect(answerFor(q('podium'), data)).toEqual(['d2', 'd1', 'd3']);
    expect(answerFor(q('fastest_lap'), data)).toEqual(['d1']);
    expect(answerFor(q('first_retirement'), data)).toEqual(['d3']);
    expect(answerFor(q('neutralisation'), data)).toBeNull(); // this source has no race control: the other one answers
  });

  it('qualifying, teams, drivers, champions, winners', () => {
    const qj = { MRData: { RaceTable: { Races: [{ QualifyingResults: [{ position: '1', Driver: { driverId: 'd1' }, Q1: '1:31.0', Q2: '1:30.5', Q3: '1:30.000' }, { position: '2', Driver: { driverId: 'd2' }, Q3: '1:30.120' }] }] } } };
    expect(parseQualifying(qj)![0]).toMatchObject({ driverId: 'd1', q3Ms: 90_000 });
    expect(parseQualifying({})).toBeNull();
    expect(parseConstructors({ MRData: { ConstructorTable: { Constructors: [{ constructorId: 'red_bull', name: 'Red Bull' }] } } })).toEqual([{ id: 'red_bull', name: 'Red Bull' }]);
    expect(parseDrivers({ MRData: { DriverTable: { Drivers: [{ driverId: 'max_verstappen', givenName: 'Max', familyName: 'Verstappen', permanentNumber: '1', code: 'VER' }] } } }, { id: 'red_bull', name: 'Red Bull' }))
      .toEqual([{ id: 'max_verstappen', name: 'Max Verstappen', number: 1, code: 'VER', teamId: 'red_bull', team: 'Red Bull' }]);
    expect(parseChampion({ MRData: { StandingsTable: { StandingsLists: [{ DriverStandings: [{ position: '1', Driver: { driverId: 'x' } }] }] } } }, 'driver')).toBe('x');
    expect(distinctWinners({ MRData: { RaceTable: { Races: [{ Results: [{ Driver: { driverId: 'a' } }] }, { Results: [{ Driver: { driverId: 'a' } }] }, { Results: [{ Driver: { driverId: 'b' } }] }] } } })).toEqual(['a', 'b']);
  });
});

describe('OpenF1', () => {
  const entries = [{ id: 'd1', name: 'Alex Moreau', number: 4 }, { id: 'd2', name: 'Kai Lindqvist', number: 16 }, { id: 'd3', name: 'Mateo Ruiz', number: 81 }];
  const drivers = driverMap([{ driver_number: 4, last_name: 'Moreau' }, { driver_number: 16 }, { driver_number: 99, last_name: 'Ruiz' }], entries);

  it('maps cars to drivers by number, then by surname', () => {
    expect(drivers.get(4)).toBe('d1');
    expect(drivers.get(16)).toBe('d2');
    expect(drivers.get(99)).toBe('d3'); // a new number, matched by surname
    expect(sectionOf('Sprint Shootout')).toBe('sprint_qualifying');
    expect(sectionOf('Practice 2')).toBeNull();
  });

  it('race: grid, fastest lap with its time, retirement lap and time, race control and tyres', () => {
    const data = sessionData('race', {
      drivers,
      results: [{ driver_number: 16, position: 1 }, { driver_number: 4, position: 2 }, { driver_number: 99, position: 3, dnf: true, number_of_laps: 9 }],
      grid: [{ driver_number: 4, position: 1 }, { driver_number: 16, position: 2 }],
      laps: [
        { driver_number: 4, lap_number: 5, lap_duration: 92.5, date_start: '2027-03-14T15:10:00Z' },
        { driver_number: 16, lap_number: 7, lap_duration: 92.5, date_start: '2027-03-14T15:13:00Z' },
        { driver_number: 99, lap_number: 9, lap_duration: 95, date_start: '2027-03-14T15:16:00Z' },
      ],
      raceControl: [{ date: '2027-03-14T15:20:00Z', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }],
      stints: [{ driver_number: 4, compound: 'INTERMEDIATE', lap_start: 1, lap_end: 3 }],
    });
    const rows = data.classification!;
    expect(rows.find((r) => r.driverId === 'd3')).toMatchObject({ status: 'dnf', retiredLap: 10, grid: 0 });
    const card = buildWeekendCard(weekend());
    const q = (k: string) => card.find((x) => x.kind === k && x.section === 'race')!;
    expect(answerFor(q('fastest_lap'), { race: data })).toEqual(['d1']); // same time, set first
    expect(answerFor(q('neutralisation'), { race: data })).toEqual(['sc']);
    expect(answerFor(q('wet_tyres'), { race: data })).toEqual(['yes']);
  });

  it('retired cars without a position go after the finishers; no grid means no grid', () => {
    const data = sessionData('race', {
      drivers,
      results: [{ driver_number: 16, position: 1 }, { driver_number: 99, position: null, dnf: true, number_of_laps: 0 }, { driver_number: 4, position: null, dnf: true, number_of_laps: 30 }],
      grid: [],
      raceControl: [{ date: '2027-03-14T15:20:00Z', category: 'Flag', flag: 'GREEN', message: 'GREEN LIGHT - PIT EXIT OPEN' }],
      stints: [{ driver_number: 16, compound: 'MEDIUM', lap_start: 1, lap_end: 58 }],
    });
    const rows = data.classification!;
    expect(rows.map((r) => [r.driverId, r.position, r.status])).toEqual([['d2', 1, 'finished'], ['d1', 2, 'dnf'], ['d3', 3, 'dnf']]);
    expect(rows.every((r) => r.grid === null)).toBe(true);
    const card = buildWeekendCard(weekend());
    const q = (k: string) => card.find((x) => x.kind === k && x.section === 'race')!;
    expect(answerFor(q('neutralisation'), { race: data })).toEqual(['none']);
    expect(answerFor(q('red_flag'), { race: data })).toEqual(['no']);
    expect(answerFor(q('wet_tyres'), { race: data })).toEqual(['no']);
    expect(answerFor(q('biggest_climber'), { race: data })).toBeNull();
    // a finisher without a position is still "can't tell"
    expect(sessionData('race', { drivers, results: [{ driver_number: 16, position: null }] }).classification).toBeNull();
  });

  it('answers safety car, red flag and tyres even when the results table cannot be read', () => {
    const card = buildWeekendCard(weekend());
    const q = (k: string) => card.find((x) => x.kind === k && x.section === 'race')!;
    // car 99 isn't on the entry list, so there's no classification...
    const data = sessionData('race', {
      drivers, results: [{ driver_number: 16, position: null }],
      raceControl: [{ date: '2027-03-14T15:20:00Z', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }, { date: '2027-03-14T16:30:00Z', category: 'Flag', flag: 'CHEQUERED', message: 'CHEQUERED FLAG' }],
      stints: [{ driver_number: 99, compound: 'INTERMEDIATE', lap_start: 1, lap_end: 8 }],
    });
    expect(data.classification).toBeNull();
    // ...but these still answer, and count as covered
    expect(answerFor(q('neutralisation'), { race: data })).toEqual(['sc']);
    expect(answerFor(q('red_flag'), { race: data })).toEqual(['no']);
    expect(answerFor(q('wet_tyres'), { race: data })).toEqual(['yes']);
    expect(sourceCovers(q('neutralisation'), data)).toBe(true);
    expect(sourceCovers(q('wet_tyres'), data)).toBe(true);
    expect(sourceCovers(q('biggest_climber'), data)).toBe(false);
    // nothing from race control yet: not covered (never "Neither" by default)
    const early = sessionData('race', { drivers, results: [], raceControl: [{ date: '2027-03-14T15:20:00Z', category: 'Flag', flag: 'GREEN', message: 'GREEN LIGHT - PIT EXIT OPEN' }] });
    expect(sourceCovers(q('neutralisation'), early)).toBe(false);
    expect(answerFor(q('neutralisation'), { race: early })).toBeNull();
    expect(answerFor(q('red_flag'), { race: early })).toBeNull();
    // tyres mid-race: not read until it's over
    const midRace = sessionData('race', { drivers, results: [], raceControl: [], stints: [{ driver_number: 16, compound: 'SOFT', lap_start: 1, lap_end: 3 }] });
    expect(answerFor(q('wet_tyres'), { race: midRace })).toBeNull();
    expect(sourceCovers(q('wet_tyres'), midRace)).toBe(false);
  });

  it('reads "VSC DEPLOYED" as a virtual safety car (Abu Dhabi 2026)', () => {
    const results = [{ driver_number: 16, position: 1 }];
    const card = buildWeekendCard(weekend());
    const sc = card.find((x) => x.kind === 'neutralisation' && x.section === 'race')!;
    const msgs = (m: string[]) => sessionData('race', { drivers, results, raceControl: [...m, 'CHEQUERED FLAG'].map((message) => ({ date: '2027-03-14T15:20:00Z', category: 'SafetyCar', message })) });
    expect(answerFor(sc, { race: msgs(['VSC DEPLOYED', 'VSC ENDING']) })).toEqual(['vsc']);
    expect(answerFor(sc, { race: msgs(['VIRTUAL SAFETY CAR DEPLOYED']) })).toEqual(['vsc']);
    expect(answerFor(sc, { race: msgs(['VSC DEPLOYED', 'SAFETY CAR DEPLOYED']) })).toEqual(['both']);
    expect(answerFor(sc, { race: msgs(['SAFETY CAR IN THIS LAP', 'VSC ENDING']) })).toEqual(['none']);
    const red = card.find((x) => x.kind === 'red_flag' && x.section === 'race')!;
    expect(answerFor(red, { race: msgs(['CHEQUERED FLAG']) })).toEqual(['no']); // "chequeRED FLAG" is not a red flag
    expect(answerFor(red, { race: msgs(['RED FLAG', 'CHEQUERED FLAG']) })).toEqual(['yes']);
  });

  it('qualifying durations become Q1/Q2/Q3; an unknown car means "can’t tell"', () => {
    const q = sessionData('qualifying', { drivers, results: [{ driver_number: 4, position: 1, duration: [91.2, 90.4, 89.9] }] });
    expect(q.classification![0]).toMatchObject({ q3Ms: 89_900 });
    expect(sessionData('race', { drivers, results: [{ driver_number: 77, position: 1 }] }).classification).toBeNull();
  });
});

describe('entry list', () => {
  it('comes from who actually raced — reserves and practice-only drivers aren’t in it', () => {
    const { parseEntryFromResults } = require('../jolpica');
    const json = { MRData: { RaceTable: { Races: [{ Results: [
      { number: '4', Driver: { driverId: 'norris', givenName: 'Lando', familyName: 'Norris', code: 'NOR', permanentNumber: '4' }, Constructor: { constructorId: 'mclaren', name: 'McLaren' } },
      { number: '81', Driver: { driverId: 'piastri', givenName: 'Oscar', familyName: 'Piastri', code: 'PIA' }, Constructor: { constructorId: 'mclaren', name: 'McLaren' } },
    ] }] } } };
    expect(parseEntryFromResults(json)).toEqual([
      { id: 'norris', name: 'Lando Norris', number: 4, code: 'NOR', teamId: 'mclaren', team: 'McLaren' },
      { id: 'piastri', name: 'Oscar Piastri', number: 81, code: 'PIA', teamId: 'mclaren', team: 'McLaren' },
    ]);
  });
});

describe('lap leaders', () => {
  it('OpenF1: the first car to complete each lap', () => {
    const drivers = new Map([[1, 'max'], [4, 'norris']]);
    const laps = [
      { driver_number: 1, lap_number: 1, date_start: '2027-03-14T15:03:00Z', lap_duration: 95.2 },
      { driver_number: 4, lap_number: 1, date_start: '2027-03-14T15:03:00.5Z', lap_duration: 94.1 },
      { driver_number: 1, lap_number: 2, date_start: '2027-03-14T15:04:35.2Z', lap_duration: 92 },
      { driver_number: 4, lap_number: 2, date_start: '2027-03-14T15:04:34.6Z', lap_duration: 93 },
      { driver_number: 99, lap_number: 2, date_start: '2027-03-14T15:00:00Z', lap_duration: 1 },
      { driver_number: 4, lap_number: 3, date_start: null, lap_duration: null },
    ];
    expect(lapLeaders(laps, drivers)).toEqual({ 1: 'norris', 2: 'max' });
  });

  it('Jolpica: the car in P1 on that lap', () => {
    const json = { MRData: { RaceTable: { Races: [{ Laps: [{ number: '25', Timings: [{ driverId: 'leclerc', position: '2' }, { driverId: 'piastri', position: '1' }] }] }] } } };
    expect(parseLapLeader(json)).toEqual({ lap: 25, driverId: 'piastri' });
    expect(parseLapLeader({ MRData: { RaceTable: { Races: [] } } })).toBeNull();
  });
});
