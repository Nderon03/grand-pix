/**
 * OpenF1 (api.openf1.org/v1) → the game's shapes. Pure functions; fetching is in ../io.ts.
 * Historical data is free and needs no key; we only read it after a session has finished.
 *
 * Endpoints used: /sessions, /drivers, /session_result, /starting_grid, /laps, /race_control, /stints
 * (each filtered by session_key). Drivers are matched to the game's driver ids by car number,
 * falling back to surname.
 *
 * NOTE: field names follow the OpenF1 documentation as of 2025 (driver_number, position, dnf, dns,
 * dsq, number_of_laps, duration, lap_duration, date_start, compound, lap_start, lap_end, category,
 * flag, message, date). Check them against openf1.org/docs before the first live weekend; every
 * reader returns null ("can't tell") rather than guessing when a field is missing.
 */
import type { ClassifiedRow, RaceControlMessage, SessionData, Stint, Status } from '../game/rules.ts';
import type { Section } from '../game/types.ts';

export const OPENF1 = 'https://api.openf1.org/v1';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** OpenF1 session names → our sections ("Sprint Shootout" was the 2023 name for Sprint Qualifying). */
export function sectionOf(sessionName: string): Section | null {
  const n = sessionName.toLowerCase();
  if (n === 'race') return 'race';
  if (n === 'sprint') return 'sprint';
  if (n === 'qualifying') return 'qualifying';
  if (n === 'sprint qualifying' || n === 'sprint shootout') return 'sprint_qualifying';
  return null; // practice: never used
}

export interface DriverRef { id: string; name: string; number: number | null }

/** car number → our driver id (for this weekend's entry list). */
export function driverMap(openf1Drivers: Json[], entries: DriverRef[]): Map<number, string> {
  const out = new Map<number, string>();
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  for (const d of openf1Drivers) {
    const num = Number(d.driver_number);
    const byNumber = entries.find((e) => e.number === num);
    const last = norm(String(d.last_name ?? String(d.full_name ?? '').split(' ').pop() ?? ''));
    const byName = entries.filter((e) => norm(e.name).endsWith(last));
    const hit = byNumber ?? (byName.length === 1 ? byName[0] : undefined);
    if (hit) out.set(num, hit.id);
  }
  return out;
}

const secToMs = (s: unknown) => (typeof s === 'number' && Number.isFinite(s) ? Math.round(s * 1000) : null);

/** Lap data → per driver: best lap (and when it was completed), last completed lap and when. */
export function lapSummary(laps: Json[]) {
  const by = new Map<number, { bestMs: number | null; bestAt: string | null; lastLap: number; lastAt: string | null }>();
  for (const l of laps) {
    const num = Number(l.driver_number);
    const cur = by.get(num) ?? { bestMs: null, bestAt: null, lastLap: 0, lastAt: null };
    const ms = secToMs(l.lap_duration);
    const end = l.date_start && ms ? new Date(Date.parse(l.date_start) + ms).toISOString() : null;
    if (ms && (cur.bestMs === null || ms < cur.bestMs)) { cur.bestMs = ms; cur.bestAt = end; }
    if (Number(l.lap_number) >= cur.lastLap && ms) { cur.lastLap = Number(l.lap_number); cur.lastAt = end; }
    by.set(num, cur);
  }
  return by;
}

/**
 * One session's data. `kind` decides what's read: qualifying times for qualifying sessions;
 * grid, laps, race control and tyres for the race and sprint.
 */
export function sessionData(kind: Section, input: {
  results: Json[]; grid?: Json[]; laps?: Json[]; raceControl?: Json[]; stints?: Json[]; drivers: Map<number, string>;
}): SessionData {
  const { drivers } = input;
  const race = kind === 'race' || kind === 'sprint';
  // race control and tyres don't depend on the classification: keep them even when it can't be read
  // (a driver we can't identify, results not out yet), so safety car, red flag and wet-tyre
  // questions still settle from them
  const raceControl: RaceControlMessage[] | null = input.raceControl
    ? input.raceControl.map((m) => ({ at: String(m.date ?? ''), category: String(m.category ?? ''), flag: m.flag ?? null, message: String(m.message ?? '') }))
    : null;
  // wet tyres only need the compound, so a car we can't name still counts (by its number)
  const stints: Stint[] | null = input.stints
    ? input.stints.map((s) => ({ driverId: drivers.get(Number(s.driver_number)) ?? `#${s.driver_number}`, compound: String(s.compound ?? ''), lapStart: Number(s.lap_start ?? 0), lapEnd: Number(s.lap_end ?? 0) }))
    : null;
  const extras = race ? { raceControl, stints } : {};
  if (!input.results.length) return { classification: null, ...extras };
  const laps = race && input.laps ? lapSummary(input.laps) : null;
  const rows: ClassifiedRow[] = [];
  // OpenF1 gives retired cars no position: place them after the finishers, most laps first
  // (DSQs last), as the official classification does
  const placed = (r: Json) => Number.isFinite(Number(r.position)) && r.position !== null && Number(r.position) > 0;
  const unplaced = input.results.filter((r) => !placed(r))
    .sort((a, b) => Number(!!a.dsq) - Number(!!b.dsq) || Number(b.number_of_laps ?? 0) - Number(a.number_of_laps ?? 0));
  const lastPlaced = Math.max(0, ...input.results.filter(placed).map((r) => Number(r.position)));
  const positionOf = (r: Json) => (placed(r) ? Number(r.position) : r.dnf || r.dns || r.dsq ? lastPlaced + 1 + unplaced.indexOf(r) : NaN);
  // no starting grid published (OpenF1 answers 404 for some races): say nothing about the grid
  const hasGrid = !!input.grid?.length;
  for (const r of input.results) {
    const id = drivers.get(Number(r.driver_number));
    if (!id) return { classification: null, ...extras }; // a driver we can't identify: let a person look
    const status: Status = r.dsq ? 'dsq' : r.dns ? 'dns' : r.dnf ? 'dnf' : 'finished';
    const row: ClassifiedRow = { driverId: id, position: positionOf(r), status };
    if (!Number.isFinite(row.position) || row.position <= 0) return { classification: null, ...extras };
    if (race) {
      const g = input.grid?.find((x) => Number(x.driver_number) === Number(r.driver_number));
      row.grid = g ? Number(g.position) : hasGrid ? 0 : null; // on the results but not the grid = pit lane start
      const l = laps?.get(Number(r.driver_number));
      row.bestLapMs = l?.bestMs ?? null;
      row.bestLapAt = l?.bestAt ?? null;
      if (status === 'dnf') { row.retiredLap = (l?.lastLap ?? Number(r.number_of_laps ?? 0)) + 1; row.retiredAt = l?.lastAt ?? null; }
      if (status === 'dns') row.retiredLap = 0;
    } else if (Array.isArray(r.duration)) {
      [row.q1Ms, row.q2Ms, row.q3Ms] = [0, 1, 2].map((i) => secToMs(r.duration[i]));
    }
    rows.push(row);
  }
  rows.sort((a, b) => a.position - b.position);
  // DSQs are listed last by the stewards' classification; keep positions unique and in order
  return { classification: rows, raceControl: race ? raceControl : undefined, stints: race ? stints : undefined, lapLeaders: race && input.laps ? lapLeaders(input.laps, drivers) : undefined };
}

/** Who led at the end of each lap: the first car to complete it. */
export function lapLeaders(laps: Json[], drivers: Map<number, string>): Record<number, string> {
  const first = new Map<number, { at: number; id: string }>();
  for (const l of laps) {
    const ms = secToMs(l.lap_duration);
    const id = drivers.get(Number(l.driver_number));
    if (!l.date_start || !ms || !id) continue;
    const end = Date.parse(l.date_start) + ms;
    const lap = Number(l.lap_number);
    const cur = first.get(lap);
    if (!cur || end < cur.at) first.set(lap, { at: end, id });
  }
  return Object.fromEntries([...first].map(([lap, v]) => [lap, v.id]));
}
