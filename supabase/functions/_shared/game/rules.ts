/**
 * The F1 rules: turning one source's timing data for a weekend into an answer for each question.
 * Each results source (OpenF1, Jolpica…) is converted into the shapes below by its own reader, so
 * the rules are written once. Anything a source doesn't say comes back as `null` ("can't tell"),
 * which sends the question to the admin queue instead of guessing.
 */
import type { ReportAnswer } from './consensus.ts';
import type { QuestionDef, Section } from './types.ts';

export type Status = 'finished' | 'dnf' | 'dns' | 'dsq';

export interface ClassifiedRow {
  driverId: string;
  /** position in the final classification (everyone has one, retirements included; DSQ last) */
  position: number;
  status: Status;
  /** starting grid position (race/sprint) */
  grid?: number | null;
  /** lap the car stopped on (DNF), 0 for a DNS */
  retiredLap?: number | null;
  /** when it stopped (to order retirements on the same lap) */
  retiredAt?: string | null;
  /** best lap in ms (race/sprint) */
  bestLapMs?: number | null;
  /** when that best lap was set (F1's tie rule: the first to set it gets fastest lap) */
  bestLapAt?: string | null;
  /** qualifying times in ms per part (Q1/Q2/Q3 or SQ1/SQ2/SQ3) */
  q1Ms?: number | null;
  q2Ms?: number | null;
  q3Ms?: number | null;
}

export interface RaceControlMessage {
  at: string;
  /** "SafetyCar", "Flag", … as the source labels it */
  category: string;
  flag?: string | null;
  message: string;
}

export interface Stint {
  driverId: string;
  /** "SOFT" | "MEDIUM" | "HARD" | "INTERMEDIATE" | "WET" */
  compound: string;
  lapStart: number;
  lapEnd: number;
}

export interface SessionData {
  /** null = the source has no classification for this session yet */
  classification: ClassifiedRow[] | null;
  /** null = this source doesn't give race control messages */
  raceControl?: RaceControlMessage[] | null;
  /** null = this source doesn't give tyre stints */
  stints?: Stint[] | null;
  /** the session didn't take place (cancelled) */
  cancelled?: boolean;
  /** who led at the end of each lap ({ lap: driverId }); undefined = this source doesn't say */
  lapLeaders?: Record<number, string> | null;
}

export type WeekendData = Partial<Record<Section, SessionData>>;

/** How many cars get through Q1, by field size (22 cars: 16, 20 cars: 15). */
export const reachesQ2 = (fieldSize: number) => (fieldSize >= 22 ? 16 : 15);

const at = (rows: ClassifiedRow[], pos: number) => rows.find((r) => r.position === pos) ?? null;
const ahead = (rows: ClassifiedRow[], ids: string[]): ReportAnswer => {
  const found = ids.map((id) => rows.find((r) => r.driverId === id));
  const started = found.filter((r): r is ClassifiedRow => !!r && r.status !== 'dns');
  if (started.length === 0) return 'void';
  // a DSQ ranks behind everyone; otherwise the classification order
  const rank = (r: ClassifiedRow | undefined) => (!r ? Infinity : r.status === 'dsq' ? 1000 + r.position : r.status === 'dns' ? 2000 : r.position);
  return [[...ids].sort((a, b) => rank(found[ids.indexOf(a)]) - rank(found[ids.indexOf(b)]))[0]];
};
const yn = (b: boolean): ReportAnswer => [b ? 'yes' : 'no'];

function fastestLap(rows: ClassifiedRow[]): ReportAnswer {
  const timed = rows.filter((r) => r.bestLapMs != null);
  if (!timed.length) return null;
  const best = Math.min(...timed.map((r) => r.bestLapMs!));
  const tied = timed.filter((r) => r.bestLapMs === best);
  if (tied.length === 1) return [tied[0].driverId];
  if (tied.some((r) => !r.bestLapAt)) return null;
  return [tied.sort((a, b) => Date.parse(a.bestLapAt!) - Date.parse(b.bestLapAt!))[0].driverId];
}

function firstRetirement(rows: ClassifiedRow[]): ReportAnswer {
  // a car that lines up but doesn't take the start retires "on lap 0"; a DSQ is not a retirement
  const out = rows.filter((r) => r.status === 'dnf' || r.status === 'dns');
  if (!out.length) return ['nobody'];
  if (out.some((r) => r.retiredLap == null)) return null;
  const lap = Math.min(...out.map((r) => r.retiredLap!));
  const first = out.filter((r) => r.retiredLap === lap);
  if (first.length === 1) return [first[0].driverId];
  // same lap: order by time; lap-1 pile-ups without times go to the admin
  if (first.some((r) => !r.retiredAt)) return null;
  const t = Math.min(...first.map((r) => Date.parse(r.retiredAt!)));
  const earliest = first.filter((r) => Date.parse(r.retiredAt!) === t);
  return earliest.length === 1 ? [earliest[0].driverId] : null;
}

function poleGap(rows: ClassifiedRow[]): ReportAnswer {
  const p1 = at(rows, 1)?.q3Ms;
  const p2 = at(rows, 2)?.q3Ms;
  if (p1 == null || p2 == null) return null;
  const gap = p2 - p1;
  return [gap < 100 ? 'lt100' : gap <= 250 ? '100_250' : 'gt250'];
}

function wetTyres(stints: Stint[] | null | undefined): ReportAnswer {
  if (!stints) return null;
  if (!stints.length) return null; // no data rather than "no stints"
  return yn(stints.some((s) => s.lapEnd >= 1 && /^(INTERMEDIATE|WET)$/i.test(s.compound)));
}

/**
 * Race control is only read once the race is over: the chequered flag is out, or the results are.
 * Before that, "can't tell" (an empty list early on must never read as "no safety car").
 */
const over = (session: SessionData | undefined): boolean => {
  const msgs = session?.raceControl;
  if (!msgs) return false;
  return !!session?.classification?.length || msgs.some((m) => (m.flag ?? '').toUpperCase() === 'CHEQUERED' || /chequered flag/i.test(m.message));
};
function raceControl(session: SessionData | undefined, test: (m: RaceControlMessage) => boolean): ReportAnswer {
  if (!over(session)) return null;
  return yn(session!.raceControl!.some(test));
}
// race control writes the VSC both ways: "VIRTUAL SAFETY CAR DEPLOYED" and "VSC DEPLOYED"
const isSafetyCar = (m: RaceControlMessage) => /safety car deployed/i.test(m.message) && !/virtual/i.test(m.message);
const isVsc = (m: RaceControlMessage) => /(virtual safety car|\bvsc)\s+deployed/i.test(m.message);
// "\bred": the CHEQUERED FLAG message ends in "red flag" too
const isRed = (m: RaceControlMessage) => (m.flag ?? '').toUpperCase() === 'RED' || /\bred flag/i.test(m.message);

/**
 * One source's answer to one question. `teamOf` maps a driver to their team for this weekend
 * (from the entry list) for "Which team qualifies highest?".
 */
export function answerFor(q: QuestionDef, data: WeekendData, teamOf?: (driverId: string) => string | undefined): ReportAnswer {
  if (q.adminConfirmOnly) return null; // Driver of the Day etc. — never from timing data

  if (q.kind === 'grand_chelem') {
    const quali = data.qualifying?.classification;
    const race = data.race?.classification;
    if (data.qualifying?.cancelled || data.race?.cancelled) return 'void';
    if (!quali || !race) return null;
    const pole = at(quali, 1)?.driverId;
    const win = at(race, 1)?.driverId;
    const fl = fastestLap(race);
    if (!pole || !win || !fl) return null;
    return yn(pole === win && fl[0] === win);
  }
  if (q.kind === 'sprint_winner_wins_race') {
    if (data.sprint?.cancelled || data.race?.cancelled) return 'void';
    const s = data.sprint?.classification;
    const r = data.race?.classification;
    if (!s || !r) return null;
    const a = at(s, 1)?.driverId;
    const b = at(r, 1)?.driverId;
    return a && b ? yn(a === b) : null;
  }

  const session = data[q.section];
  if (session?.cancelled) return 'void';
  // race control and tyres: answered from those alone (no classification needed)
  if (q.kind === 'safety_car') return raceControl(session, isSafetyCar);
  if (q.kind === 'virtual_safety_car') return raceControl(session, isVsc);
  if (q.kind === 'red_flag') return raceControl(session, isRed);
  if (q.kind === 'wet_tyres') return over(session) || !!session?.classification?.length ? wetTyres(session?.stints) : null;
  if (q.kind === 'neutralisation') {
    if (!over(session)) return null;
    const msgs = session!.raceControl!;
    const sc = msgs.some(isSafetyCar);
    const vsc = msgs.some(isVsc);
    return [sc && vsc ? 'both' : sc ? 'sc' : vsc ? 'vsc' : 'none'];
  }
  const rows = session?.classification;
  if (!rows || !rows.length) return null;

  switch (q.kind) {
    case 'pole':
    case 'winner': {
      const r = at(rows, 1);
      return r ? [r.driverId] : null;
    }
    case 'front_row_p2': {
      const r = at(rows, 2);
      return r ? [r.driverId] : null;
    }
    case 'best_team_quali': {
      const p1 = at(rows, 1);
      const team = p1 && teamOf ? teamOf(p1.driverId) : undefined;
      return team ? [team] : null;
    }
    case 'pole_gap':
      return poleGap(rows);
    case 'reaches_q3': {
      const r = rows.find((x) => x.driverId === q.about![0]);
      if (!r) return 'void';
      return yn(r.position <= 10);
    }
    case 'reaches_q2': {
      const r = rows.find((x) => x.driverId === q.about![0]);
      if (!r) return 'void';
      return yn(r.position <= reachesQ2(rows.length));
    }
    case 'out_in_q1': {
      const cut = reachesQ2(rows.length);
      const out = (q.about ?? []).filter((id) => {
        const r = rows.find((x) => x.driverId === id);
        return r && r.position > cut;
      });
      return out.length ? out : ['none'];
    }
    case 'teammate_quali':
    case 'teammate_race':
      return ahead(rows, q.about!);
    case 'podium': {
      const top = [1, 2, 3].map((p) => at(rows, p)?.driverId);
      return top.every(Boolean) ? (top as string[]) : null; // in order: P1, P2, P3
    }
    case 'fastest_lap':
      return fastestLap(rows);
    case 'pole_wins':
    case 'winner_grid': {
      const w = at(rows, 1);
      if (!w || w.grid == null) return null;
      if (q.kind === 'pole_wins') return yn(w.grid === 1);
      // grid 0 = pit lane start
      const g = w.grid === 0 ? 99 : w.grid;
      return [g === 1 ? 'p1' : g <= 3 ? 'p2_3' : g <= 10 ? 'p4_10' : 'p11'];
    }
    case 'non_finishers': {
      const n = rows.filter((r) => r.status !== 'finished').length;
      return [n === 0 ? '0' : n <= 2 ? '1_2' : n <= 4 ? '3_4' : '5'];
    }
    case 'first_retirement':
      return firstRetirement(rows);
    case 'biggest_climber': {
      // places gained from the grid by classified finishers; a pit-lane start counts as last
      const finishers = rows.filter((r) => r.status === 'finished');
      if (!finishers.length || finishers.some((r) => r.grid == null)) return null;
      const gain = (r: ClassifiedRow) => (r.grid ? r.grid : rows.length) - r.position;
      const best = Math.max(...finishers.map(gain));
      if (best <= 0) return ['nobody'];
      return finishers.filter((r) => gain(r) === best).map((r) => r.driverId);
    }
    case 'leader_at_lap': {
      const lap = lapOf(q.key);
      const leaders = session?.lapLeaders;
      if (!lap || !leaders) return null;
      if (leaders[lap]) return [leaders[lap]];
      // the race never got that far (shortened): nobody can be right
      const laps = Object.keys(leaders).map(Number);
      return laps.length && Math.max(...laps) < lap && rows.length ? 'void' : null;
    }
    case 'top_ten': {
      const r = rows.find((x) => x.driverId === q.about![0]);
      if (!r || r.status === 'dns') return 'void';
      return yn(r.status !== 'dsq' && r.position <= 10);
    }
    default:
      return null;
  }
}

/**
 * Picks naming a driver who wasn't in that session at all (replaced by a reserve, withdrew) are
 * void for that player only: 0 points, Push Lap refunded. A driver who is classified, even as a
 * DNS, took part, so a pick on them is simply wrong. Returns the option keys to void.
 */
export function absentDriverOptions(q: QuestionDef, data: WeekendData, entryList: string[]): string[] {
  if (q.weekend) return [];
  const rows = data[q.section]?.classification;
  if (!rows || !rows.length) return [];
  const present = new Set(rows.map((r) => r.driverId));
  const drivers = new Set(entryList);
  return q.options.map((o) => o.key).filter((k) => drivers.has(k) && !present.has(k));
}

/**
 * Does this source's data for the question's session say anything about it at all? A source
 * without race control messages (Jolpica, formula1.com) has no view on safety cars or red flags,
 * so it stays silent instead of reporting "can't tell" (which would send the question to the admin
 * queue). Weekend questions span sessions and are judged by answerFor as before.
 */
export function sourceCovers(q: QuestionDef, session: SessionData | undefined): boolean {
  if (!session) return false;
  if (session.cancelled) return true;
  // race control and tyres don't need the classification
  if (['safety_car', 'virtual_safety_car', 'red_flag', 'neutralisation'].includes(q.kind)) return over(session);
  if (q.kind === 'wet_tyres') return !!session.stints?.length && (over(session) || !!session.classification?.length);
  const rows = session.classification;
  if (!rows?.length) return false;
  switch (q.kind) {
    case 'fastest_lap':
      return rows.some((r) => r.bestLapMs != null);
    case 'leader_at_lap':
      return !!session.lapLeaders;
    case 'winner_grid':
    case 'pole_wins':
    case 'biggest_climber':
      return rows.some((r) => r.grid != null);
    default:
      return true;
  }
}

/** The lap a live "who leads after lap N?" question is about (from its key: r_live_lead_25). */
export function lapOf(key: string): number | null {
  const m = /_lead_(\d+)$/.exec(key);
  return m ? Number(m[1]) : null;
}
