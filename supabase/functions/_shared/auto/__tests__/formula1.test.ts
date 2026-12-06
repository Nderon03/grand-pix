import { f1Drivers, formula1Session, linkFor, raceLinks, readTable } from '../formula1';
import { driverMap } from '../openf1';
import { answerFor, sourceCovers, type SessionData } from '../../game/rules';
import type { QuestionDef } from '../../game/types';

// The markup formula1.com uses (trimmed): classes, a driver cell with first name, surname and code.
const cell = (v: string) => `<td class="typography-module_body-s-semibold__O2lOH Table-module_cell__3rpTC">${v}</td>`;
const driver = (first: string, last: string, code: string) =>
  `<span class="flex gap-px-10"><span class="DriverAvatar-module_driveravatar__CrhU8"><img src="https://media.formula1.com/x.webp" alt=""/></span><span><span class="max-lg:hidden">${first}</span> <span class="max-md:hidden">${last}</span><span class="md:hidden">${code}</span></span></span>`;
const team = (name: string) => `<span class="inline-flex gap-px-10"><span class="TeamLogo-module_teamlogo__lA3j1" style="background-color:#3671c6"><img src="x" alt=""/></span>${name}</span>`;
const page = (head: string[], rows: string[][]) =>
  `<!DOCTYPE html><html><body><nav>menu</nav><table class="Table-module_table__cKsW2"><thead class="t"><tr>${head.map((h) => `<th class="c">${h}</th>`).join('')}</tr></thead>` +
  `<tbody class="Table-module_tbody__KEiSx">${rows.map((r) => `<tr class="Table-module_body-row__shKd-">${r.map(cell).join('')}</tr>`).join('')}</tbody></table></body></html>`;

const D: [number, string, string, string, string][] = [
  [6, 'Isack', 'Hadjar', 'HAD', 'Red Bull Racing'],
  [12, 'Kimi', 'Antonelli', 'ANT', 'Mercedes'],
  [63, 'George', 'Russell', 'RUS', 'Mercedes'],
  [3, 'Max', 'Verstappen', 'VER', 'Red Bull Racing'],
  [27, 'Nico', 'Hulkenberg', 'HUL', 'Audi'],
  [14, 'Fernando', 'Alonso', 'ALO', 'Aston Martin'],
];
const entries = [
  { id: 'hadjar', name: 'Isack Hadjar', number: 6 },
  { id: 'antonelli', name: 'Andrea Kimi Antonelli', number: 12 },
  { id: 'russell', name: 'George Russell', number: 63 },
  { id: 'max_verstappen', name: 'Max Verstappen', number: 3 },
  { id: 'hulkenberg', name: 'Nico Hülkenberg', number: 27 },
  { id: 'alonso', name: 'Fernando Alonso', number: 14 },
];
const who = (n: number) => { const d = D.find((x) => x[0] === n)!; return [driver(d[1], d[2], d[3]), team(d[4])]; };

// Abu Dhabi 2026 qualifying, as published (top 4 + a Q2 exit with a DNF + a Q1 exit)
const quali = page(['Pos.', 'No.', 'Driver', 'Team', 'Q1', 'Q2', 'Q3', 'Laps'], [
  ['1', '6', ...who(6), '1:24.544', '1:24.110', '1:23.956', '15'],
  ['2', '12', ...who(12), '1:25.142', '1:24.692', '1:24.073', '20'],
  ['3', '63', ...who(63), '1:24.965', '1:24.495', '1:24.160', '19'],
  ['4', '3', ...who(3), '1:24.635', '1:24.171', '1:24.164', '15'],
  ['5', '27', ...who(27), '1:25.414', 'DNF', '', '15'],
  ['6', '14', ...who(14), '1:26.513', '', '', '9'],
]);
// a race in the Qatar 2026 layout: lapped cars, a DSQ and two non-classified retirements
const race = page(['Pos.', 'No.', 'Driver', 'Team', 'Laps', 'Time / Retired', 'Pts.'], [
  ['1', '12', ...who(12), '57', '1:23:58.209', '25'],
  ['2', '63', ...who(63), '57', '+31.476s', '18'],
  ['3', '3', ...who(3), '57', '+34.254s', '15'],
  ['4', '6', ...who(6), '56', '+1 lap', '12'],
  ['NC', '14', ...who(14), '34', 'DNF', '0'],
  ['DQ', '27', ...who(27), '57', 'DSQ', '0'],
]);
const grid = page(['Pos.', 'No.', 'Driver', 'Team', 'Time'], [
  ['1', '6', ...who(6), '1:23.956'], ['2', '12', ...who(12), '1:24.073'], ['3', '63', ...who(63), '1:24.160'],
  ['4', '3', ...who(3), '1:24.164'], ['5', '14', ...who(14), '1:26.513'], // Hülkenberg: pit lane, not on the grid
]);
const fastest = page(['Pos.', 'No.', 'Driver', 'Team', 'Lap', 'Time of Day', 'Time', 'Avg. Speed'], [
  ['1', '12', ...who(12), '37', '19:58:46', '1:25.407', '228.416'],
  ['2', '3', ...who(3), '57', '20:28:05', '1:26.142', '226.467'],
]);
const empty = page(['Pos.', 'No.', 'Driver', 'Team', 'Laps', 'Time / Retired', 'Pts.'], [['Error No results available']]);

const map = (html: string) => driverMap(f1Drivers(readTable(html)!), entries);
const Q = (kind: QuestionDef['kind'], section: QuestionDef['section'], extra: Partial<QuestionDef> = {}): QuestionDef => ({
  key: kind, section, kind, prompt: '', pushable: true, adminConfirmOnly: false, minSources: 2,
  options: [...entries.map((e) => ({ key: e.id, label: e.name, points: 10, pushPenalty: 5 })), { key: 'yes', label: 'Yes', points: 10, pushPenalty: 5 }, { key: 'no', label: 'No', points: 10, pushPenalty: 5 }], ...extra,
});

describe('formula1.com', () => {
  it('finds every round on the season page, in calendar order, once each', () => {
    const html = ['1279/australia', '1280/china', '1308/bahrain', '1302/abu-dhabi'].map((l) => `<a href="/en/results/2026/races/${l}/race-result">x</a>`).join('')
      + '<a href="/en/results/2026/races/1280/china/qualifying">again</a><a href="/en/results/2025/races/1200/old/race-result">last year</a>';
    const links = raceLinks(html, 2026);
    expect(links).toEqual(['1279/australia', '1280/china', '1308/bahrain', '1302/abu-dhabi']);
    expect(linkFor(links, 4, 4)).toBe('1302/abu-dhabi');
    // the page and our calendar don't have the same number of rounds: can't be sure which is which
    expect(linkFor(links, 4, 5)).toBeNull();
    expect(linkFor(links, 0, 4)).toBeNull();
  });

  it('reads a results table, and "No results available" as nothing', () => {
    expect(readTable(quali)!.head).toEqual(['Pos.', 'No.', 'Driver', 'Team', 'Q1', 'Q2', 'Q3', 'Laps']);
    expect(readTable(quali)!.rows[0].slice(0, 4)).toEqual(['1', '6', 'Isack Hadjar HAD', 'Red Bull Racing']);
    expect(readTable(empty)).toBeNull();
    expect(readTable('<html>blocked</html>')).toBeNull();
    expect(readTable(null)).toBeNull();
  });

  it('matches drivers by car number (and the name without its code)', () => {
    expect(f1Drivers(readTable(quali)!)[0]).toEqual({ driver_number: 6, full_name: 'Isack Hadjar' });
    expect(map(quali).get(12)).toBe('antonelli');
    expect(map(quali).size).toBe(6);
  });

  it('qualifying: positions and Q1/Q2/Q3 times; DNF or no time is no time', () => {
    const s = formula1Session('qualifying', { results: quali }, map(quali));
    const rows = s.classification!;
    expect(rows.map((r) => r.driverId)).toEqual(['hadjar', 'antonelli', 'russell', 'max_verstappen', 'hulkenberg', 'alonso']);
    expect(rows[0]).toMatchObject({ position: 1, status: 'finished', q1Ms: 84544, q2Ms: 84110, q3Ms: 83956 });
    expect(rows[4]).toMatchObject({ q2Ms: null, q3Ms: null });
    // the same answers the game would get from any other source
    expect(answerFor(Q('pole', 'qualifying'), { qualifying: s })).toEqual(['hadjar']);
    expect(answerFor(Q('pole_gap', 'qualifying', { options: [{ key: 'lt100', label: '', points: 1, pushPenalty: 5 }, { key: '100_250', label: '', points: 1, pushPenalty: 5 }, { key: 'gt250', label: '', points: 1, pushPenalty: 5 }] }), { qualifying: s })).toEqual(['100_250']);
    expect(answerFor(Q('teammate_quali', 'qualifying', { about: ['russell', 'antonelli'] }), { qualifying: s })).toEqual(['antonelli']);
  });

  it('race: classified, lapped, retired (NC/DNF) and disqualified; grid with a pit lane start; fastest lap', () => {
    const s = formula1Session('race', { results: race, grid, fastest }, map(race));
    const by = Object.fromEntries(s.classification!.map((r) => [r.driverId, r]));
    expect(by.antonelli).toMatchObject({ position: 1, status: 'finished', grid: 2, bestLapMs: 85407 });
    expect(by.hadjar).toMatchObject({ position: 4, status: 'finished', grid: 1 });
    expect(by.alonso).toMatchObject({ position: 5, status: 'dnf', retiredLap: 35 });
    expect(by.hulkenberg).toMatchObject({ position: 6, status: 'dsq', grid: 0 });
    expect(answerFor(Q('podium', 'race', { picks: 3, ordered: true, multiCorrect: true }), { race: s })).toEqual(['antonelli', 'russell', 'max_verstappen']);
    expect(answerFor(Q('fastest_lap', 'race'), { race: s })).toEqual(['antonelli']);
    expect(answerFor(Q('first_retirement', 'race', { options: [...entries.map((e) => ({ key: e.id, label: '', points: 1, pushPenalty: 5 }))] }), { race: s })).toEqual(['alonso']);
    expect(answerFor(Q('top_ten', 'race', { about: ['hulkenberg'] }), { race: s })).toEqual(['no']);
  });

  it('a non-starter is a DNS, on lap 0', () => {
    const dns = page(['Pos.', 'No.', 'Driver', 'Team', 'Laps', 'Time / Retired', 'Pts.'], [
      ['1', '12', ...who(12), '57', '1:23:58.209', '25'], ['NC', '3', ...who(3), '0', 'DNS', '0'],
    ]);
    const s = formula1Session('race', { results: dns }, map(dns));
    expect(s.classification![1]).toMatchObject({ driverId: 'max_verstappen', status: 'dns', retiredLap: 0 });
  });

  it('says nothing rather than guess: an unknown car, positions out of order, an empty page', () => {
    const stranger = page(['Pos.', 'No.', 'Driver', 'Team', 'Q1', 'Q2', 'Q3', 'Laps'], [['1', '99', driver('New', 'Driver', 'NEW'), team('X'), '1:24.000', '', '', '3']]);
    expect(formula1Session('qualifying', { results: stranger }, map(quali)).classification).toBeNull();
    const shuffled = page(['Pos.', 'No.', 'Driver', 'Team', 'Q1', 'Q2', 'Q3', 'Laps'], [['2', '6', ...who(6), '1:24.0', '', '', '3'], ['1', '12', ...who(12), '1:24.1', '', '', '3']]);
    expect(formula1Session('qualifying', { results: shuffled }, map(quali)).classification).toBeNull();
    expect(formula1Session('race', { results: empty }, map(race)).classification).toBeNull();
  });
});

describe('which source covers which question', () => {
  const rows = [{ driverId: 'a', position: 1, status: 'finished' as const }];
  const jolpicaLike: SessionData = { classification: rows };
  const formula1NoGrid: SessionData = { classification: [{ ...rows[0], grid: null }], raceControl: null, stints: null };
  const openf1Like: SessionData = { classification: [{ ...rows[0], grid: 1, bestLapMs: 90000 }], raceControl: [{ at: 't', category: 'Flag', flag: 'CHEQUERED', message: 'CHEQUERED FLAG' }], stints: [{ driverId: 'a', compound: 'SOFT', lapStart: 1, lapEnd: 50 }], lapLeaders: { 25: 'a' } };

  it('a source without race control, tyres or a grid stays out of those questions (so they don’t go to the admin)', () => {
    for (const k of ['safety_car', 'neutralisation', 'red_flag', 'wet_tyres', 'leader_at_lap', 'biggest_climber', 'fastest_lap'] as const) {
      expect([k, sourceCovers(Q(k, 'race'), jolpicaLike)]).toEqual([k, false]);
      expect([k, sourceCovers(Q(k, 'race'), formula1NoGrid)]).toEqual([k, false]);
      expect([k, sourceCovers(Q(k, 'race'), openf1Like)]).toEqual([k, true]);
    }
  });
  it('everything a classification answers is covered; no data or no session is not', () => {
    expect(sourceCovers(Q('podium', 'race'), jolpicaLike)).toBe(true);
    expect(sourceCovers(Q('pole', 'qualifying'), formula1NoGrid)).toBe(true);
    expect(sourceCovers(Q('podium', 'race'), { classification: null })).toBe(false);
    expect(sourceCovers(Q('podium', 'race'), undefined)).toBe(false);
    expect(sourceCovers(Q('red_flag', 'race'), { classification: null, cancelled: true })).toBe(true);
  });
});
