import { absentDriverOptions, answerFor, reachesQ2, type WeekendData } from '../rules';
import { buildWeekendCard } from '../templates';
import type { QuestionDef, QuestionKind } from '../types';
import { classify, ids, teamOf, weekend } from './fixtures';

const card = buildWeekendCard(weekend(false));
// kinds no longer on the card (the rules still answer them) are built here
const QUALI = ['front_row_p2', 'best_team_quali', 'out_in_q1'];
const ABOUT: Partial<Record<QuestionKind, string[]>> = { out_in_q1: ['d15', 'd17', 'd19', 'd21'] };
const Q = (kind: QuestionKind, section?: string): QuestionDef =>
  card.find((q) => q.kind === kind && (!section || q.section === section)) ?? {
    key: kind, kind, prompt: '', section: (section ?? (QUALI.includes(kind) ? 'qualifying' : 'race')) as QuestionDef['section'],
    options: [...order.map((id) => ({ key: id, label: id, points: 10, pushPenalty: 5 }))], pushable: true, adminConfirmOnly: false, minSources: 2,
    about: ABOUT[kind], weekend: kind === 'grand_chelem' || kind === 'sprint_winner_wins_race',
  };
const order = ids();

describe('qualifying', () => {
  const data: WeekendData = {
    qualifying: { classification: classify(['d3', 'd1', ...order.filter((d) => d !== 'd3' && d !== 'd1')], { d3: { q3Ms: 80_000 }, d1: { q3Ms: 80_180 } }) },
  };
  it('pole, P2 and best team', () => {
    expect(answerFor(Q('pole', 'qualifying'), data)).toEqual(['d3']);
    expect(answerFor(Q('front_row_p2', 'qualifying'), data)).toEqual(['d1']);
    expect(answerFor(Q('best_team_quali'), data, teamOf)).toEqual(['t2']);
  });
  it('gap bands', () => {
    expect(answerFor(Q('pole_gap'), data)).toEqual(['100_250']);
  });
  it('Q3 and Q1 cut-offs follow the field size', () => {
    expect(reachesQ2(22)).toBe(16);
    expect(reachesQ2(20)).toBe(15);
    expect(answerFor(Q('reaches_q3'), data)).toEqual(['no']); // d11 is P11
    expect(answerFor(Q('out_in_q1'), data)).toEqual(['d17', 'd19', 'd21']);
  });
  it('"None of them" when every watched driver gets through Q1', () => {
    const d: WeekendData = { qualifying: { classification: classify(['d15', 'd17', 'd19', 'd21', ...order.filter((x) => !['d15', 'd17', 'd19', 'd21'].includes(x))]) } };
    expect(answerFor(Q('out_in_q1'), d)).toEqual(['none']);
  });
  it('no times → the gap question waits for a person', () => {
    expect(answerFor(Q('pole_gap'), { qualifying: { classification: classify(order) } })).toBeNull();
  });
});

describe('race', () => {
  const race = (over = {}, extra = {}) => ({ race: { classification: classify(order, over), ...extra } });

  it('winner, podium in order, pole wins, winner grid band', () => {
    const d = race({ d1: { grid: 5 } });
    expect(answerFor(Q('winner', 'race'), d)).toEqual(['d1']);
    expect(answerFor(Q('podium', 'race'), d)).toEqual(['d1', 'd2', 'd3']);
    expect(answerFor(Q('pole_wins', 'race'), d)).toEqual(['no']);
    expect(answerFor(Q('winner_grid'), d)).toEqual(['p4_10']);
    expect(answerFor(Q('winner_grid'), race({ d1: { grid: 0 } }))).toEqual(['p11']); // pit lane start
  });

  it('biggest climber: most places gained from the grid by a finisher (ties all count)', () => {
    expect(answerFor(Q('biggest_climber', 'race'), race())).toEqual(['nobody']);
    expect(answerFor(Q('biggest_climber', 'race'), race({ d9: { grid: 18 }, d12: { grid: 21 } }))).toEqual(['d9', 'd12']);
    // a pit-lane start counts as last on the grid; a retirement can't be the climber
    expect(answerFor(Q('biggest_climber', 'race'), race({ d5: { grid: 0 }, d3: { grid: 22, status: 'dnf' } }))).toEqual(['d5']);
    expect(answerFor(Q('biggest_climber', 'race'), race({ d5: { grid: null } }))).toBeNull();
  });

  it('live call: who led after lap 25, from the lap leaders; a race that stopped short is void', () => {
    const q = Q('leader_at_lap', 'race');
    expect(q.key).toBe('r_live_lead_25');
    expect(answerFor(q, race({}, { lapLeaders: { 24: 'd3', 25: 'd2' } }))).toEqual(['d2']);
    expect(answerFor(q, race({}, { lapLeaders: { 1: 'd1', 18: 'd1' } }))).toBe('void');
    expect(answerFor(q, race())).toBeNull();
  });

  it('fastest lap: equal times go to whoever set it first', () => {
    const d = race({
      d4: { bestLapMs: 90_000, bestLapAt: '2027-03-14T16:30:00Z' },
      d7: { bestLapMs: 90_000, bestLapAt: '2027-03-14T16:10:00Z' },
      d9: { bestLapMs: 90_500 },
    });
    expect(answerFor(Q('fastest_lap'), d)).toEqual(['d7']);
    expect(answerFor(Q('fastest_lap'), race({ d4: { bestLapMs: 1 }, d7: { bestLapMs: 1 } }))).toBeNull();
  });

  it('safety car, VSC and red flag from race control messages', () => {
    const msgs = [
      { at: 't', category: 'SafetyCar', message: 'VIRTUAL SAFETY CAR DEPLOYED' },
      { at: 't', category: 'Flag', flag: 'YELLOW', message: 'YELLOW IN TRACK SECTOR 3' },
    ];
    const d = race({}, { raceControl: msgs });
    expect(answerFor(Q('safety_car', 'race'), d)).toEqual(['no']);
    expect(answerFor(Q('virtual_safety_car'), d)).toEqual(['yes']);
    expect(answerFor(Q('red_flag'), d)).toEqual(['no']);
    expect(answerFor(Q('safety_car', 'race'), race({}, { raceControl: [{ at: 't', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }] }))).toEqual(['yes']);
    expect(answerFor(Q('red_flag'), race({}, { raceControl: [{ at: 't', category: 'Flag', flag: 'RED', message: 'RED FLAG' }] }))).toEqual(['yes']);
    expect(answerFor(Q('safety_car', 'race'), race())).toBeNull(); // source has no messages
  });

  it('safety car or VSC: one question, four answers', () => {
    const sc = { at: 't', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' };
    const vsc = { at: 't', category: 'SafetyCar', message: 'VIRTUAL SAFETY CAR DEPLOYED' };
    const n = Q('neutralisation', 'race');
    expect(answerFor(n, race({}, { raceControl: [] }))).toEqual(['none']);
    expect(answerFor(n, race({}, { raceControl: [vsc] }))).toEqual(['vsc']);
    expect(answerFor(n, race({}, { raceControl: [sc] }))).toEqual(['sc']);
    expect(answerFor(n, race({}, { raceControl: [vsc, sc] }))).toEqual(['both']);
    expect(answerFor(n, race())).toBeNull();
  });

  it('reach Q2: the cut follows the field size', () => {
    const q2 = { ...Q('reaches_q3'), kind: 'reaches_q2' as const, about: ['d16'] };
    expect(answerFor(q2, { qualifying: { classification: classify(order) } })).toEqual(['yes']); // P16 of 22
    expect(answerFor(q2, { qualifying: { classification: classify(order.slice(0, 20)) } })).toEqual(['no']); // P16 of 20
  });

  it('inters/wets: any racing stint on them counts', () => {
    const dry = [{ driverId: 'd1', compound: 'MEDIUM', lapStart: 1, lapEnd: 30 }];
    expect(answerFor(Q('wet_tyres', 'race'), race({}, { stints: dry }))).toEqual(['no']);
    expect(answerFor(Q('wet_tyres', 'race'), race({}, { stints: [...dry, { driverId: 'd2', compound: 'INTERMEDIATE', lapStart: 1, lapEnd: 3 }] }))).toEqual(['yes']);
    expect(answerFor(Q('wet_tyres', 'race'), race({}, { stints: [] }))).toBeNull();
  });

  it('non-finishers counts DNF, DNS and DSQ', () => {
    expect(answerFor(Q('non_finishers'), race())).toEqual(['0']);
    expect(answerFor(Q('non_finishers'), race({ d20: { status: 'dnf', retiredLap: 3 }, d21: { status: 'dns', retiredLap: 0 }, d22: { status: 'dsq' } }))).toEqual(['3_4']);
  });

  it('first retirement: earliest lap, then earliest time; DSQ is not a retirement', () => {
    expect(answerFor(Q('first_retirement'), race({ d22: { status: 'dsq' } }))).toEqual(['nobody']);
    expect(answerFor(Q('first_retirement'), race({ d20: { status: 'dnf', retiredLap: 12 }, d21: { status: 'dnf', retiredLap: 30 } }))).toEqual(['d20']);
    const sameLap = { d20: { status: 'dnf' as const, retiredLap: 1, retiredAt: '2027-03-14T15:03:00Z' }, d21: { status: 'dnf' as const, retiredLap: 1, retiredAt: '2027-03-14T15:02:00Z' } };
    expect(answerFor(Q('first_retirement'), race(sameLap))).toEqual(['d21']);
    // lap-1 pile-up without times: a person decides
    expect(answerFor(Q('first_retirement'), race({ d20: { status: 'dnf', retiredLap: 1 }, d21: { status: 'dnf', retiredLap: 1 } }))).toBeNull();
  });

  it('teammate battles: classification order, DSQ last, both missing → void', () => {
    const tm = Q('teammate_race', 'race'); // d5 vs d6
    expect(answerFor(tm, race())).toEqual(['d5']);
    expect(answerFor(tm, race({ d5: { status: 'dsq' } }))).toEqual(['d6']);
    expect(answerFor(tm, race({ d5: { status: 'dns' }, d6: { status: 'dns' } }))).toBe('void');
  });

  it('top ten for a named driver', () => {
    expect(answerFor(Q('top_ten'), race())).toEqual(['yes']); // d9 P9
    expect(answerFor(Q('top_ten'), race({ d9: { status: 'dsq' } }))).toEqual(['no']);
  });

  it('Driver of the Day never comes from timing data', () => {
    expect(answerFor(Q('driver_of_the_day'), race())).toBeNull();
  });

  it('a cancelled session voids its questions', () => {
    expect(answerFor(Q('winner', 'race'), { race: { classification: null, cancelled: true } })).toBe('void');
  });
});

describe('weekend questions', () => {
  it('pole + win + fastest lap', () => {
    const d: WeekendData = {
      qualifying: { classification: classify(order) },
      race: { classification: classify(order, { d1: { bestLapMs: 1 }, d2: { bestLapMs: 2 } }) },
    };
    expect(answerFor(Q('grand_chelem'), d)).toEqual(['yes']);
  });
  it('Sprint winner wins the race', () => {
    const d: WeekendData = { sprint: { classification: classify(order) }, race: { classification: classify(['d2', ...order.filter((x) => x !== 'd2')]) } };
    expect(answerFor(Q('sprint_winner_wins_race'), d)).toEqual(['no']);
  });
});

describe('absent drivers', () => {
  it('picks on a driver not in the session are voided for that player; classified DNS is not absent', () => {
    const withoutD5 = order.filter((d) => d !== 'd5');
    const d: WeekendData = { race: { classification: classify([...withoutD5, 'res1'], { d6: { status: 'dns' } }) } };
    const entry = [...order, 'res1'];
    expect(absentDriverOptions(Q('winner', 'race'), d, entry)).toEqual(['d5']);
  });
});
