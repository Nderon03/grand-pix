/**
 * Jolpica-F1 (the Ergast-compatible API at api.jolpi.ca/ergast/f1) → the game's shapes.
 * Pure functions over the JSON the API returns; the fetching lives in ../io.ts.
 *
 * Endpoints used (Ergast scheme):
 *   /{season}.json                          the calendar, with session dates and times
 *   /{season}/{round}/qualifying.json       qualifying classification (Q1/Q2/Q3 times)
 *   /{season}/{round}/sprint.json           sprint classification
 *   /{season}/{round}/results.json          race classification (grid, laps, status, fastest lap)
 *   /{season}/constructors.json             the teams
 *   /{season}/constructors/{id}/drivers.json  who drives for them
 *   /{season}/driverStandings.json, /constructorStandings.json   end-of-season champions
 */
import type { ClassifiedRow, Status } from '../game/rules.ts';
import type { Section } from '../game/types.ts';

export const JOLPICA = 'https://api.jolpi.ca/ergast/f1';

/** Typical session lengths, used for "has it finished?" (the API only gives start times). */
export const SESSION_MINUTES: Record<Section, number> = { sprint_qualifying: 50, sprint: 45, qualifying: 65, race: 120 };

export interface PlannedSession { kind: Section; start: string; end: string }
export interface PlannedWeekend { season: number; round: number; name: string; circuit: string; sprint: boolean; sessions: PlannedSession[] }

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const at = (d?: { date?: string; time?: string } | null): string | null =>
  d?.date ? new Date(`${d.date}T${(d.time ?? '00:00:00Z').replace(/Z?$/, 'Z')}`).toISOString() : null;

export function parseSchedule(json: Json): PlannedWeekend[] {
  const races: Json[] = json?.MRData?.RaceTable?.Races ?? [];
  return races.map((r) => {
    const sessions: PlannedSession[] = [];
    const add = (kind: Section, start: string | null) => {
      if (start) sessions.push({ kind, start, end: new Date(Date.parse(start) + SESSION_MINUTES[kind] * 60_000).toISOString() });
    };
    add('sprint_qualifying', at(r.SprintQualifying ?? r.SprintShootout));
    add('sprint', at(r.Sprint));
    add('qualifying', at(r.Qualifying));
    add('race', at({ date: r.date, time: r.time }));
    sessions.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    return {
      season: Number(r.season), round: Number(r.round), name: String(r.raceName), circuit: String(r.Circuit?.circuitName ?? ''),
      sprint: sessions.some((s) => s.kind === 'sprint'), sessions,
    };
  });
}

/** "1:32.456" or "92.456" → ms. */
export function timeMs(t?: string | null): number | null {
  if (!t) return null;
  const m = String(t).match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  return Math.round(((m[1] ? Number(m[1]) * 60 : 0) + Number(m[2])) * 1000);
}

/**
 * Ergast status → the game's status. positionText: a number when classified, "R" retired,
 * "D" disqualified, "W" withdrawn/did not start, "N" not classified, "E" excluded, "F" failed to qualify.
 */
export function statusOf(r: Json): Status {
  const pt = String(r.positionText ?? '');
  const st = String(r.status ?? '').toLowerCase();
  if (pt === 'D' || pt === 'E' || st.includes('disqualified')) return 'dsq';
  if (pt === 'W' || pt === 'F' || st.includes('did not start') || st.includes('withdrew')) return 'dns';
  if (pt === 'R' || pt === 'N') return 'dnf';
  if (st === 'finished' || /^\+\d+ laps?$/.test(st) || st === 'lapped') return 'finished';
  return /^\d+$/.test(pt) ? 'finished' : 'dnf';
}

export function parseRaceResults(json: Json, key: 'Results' | 'SprintResults' = 'Results'): ClassifiedRow[] | null {
  const race = json?.MRData?.RaceTable?.Races?.[0];
  const rows: Json[] = race?.[key] ?? [];
  if (!rows.length) return null;
  return rows.map((r) => {
    const status = statusOf(r);
    const laps = Number(r.laps ?? 0);
    return {
      driverId: String(r.Driver?.driverId),
      position: Number(r.position),
      status,
      grid: r.grid !== undefined ? Number(r.grid) : null,
      // stopped on the lap after the last one completed; a non-starter "retires on lap 0"
      retiredLap: status === 'dnf' ? laps + 1 : status === 'dns' ? 0 : null,
      bestLapMs: timeMs(r.FastestLap?.Time?.time),
      bestLapAt: null, // not given by this source: equal times are left to the other source
    };
  });
}

export function parseQualifying(json: Json): ClassifiedRow[] | null {
  const rows: Json[] = json?.MRData?.RaceTable?.Races?.[0]?.QualifyingResults ?? [];
  if (!rows.length) return null;
  return rows.map((r) => ({
    driverId: String(r.Driver?.driverId),
    position: Number(r.position),
    status: 'finished' as Status,
    q1Ms: timeMs(r.Q1), q2Ms: timeMs(r.Q2), q3Ms: timeMs(r.Q3),
  }));
}

export interface EntryDriver { id: string; name: string; number: number | null; code: string | null; teamId: string; team: string }

export function parseConstructors(json: Json): { id: string; name: string }[] {
  return (json?.MRData?.ConstructorTable?.Constructors ?? []).map((c: Json) => ({ id: String(c.constructorId), name: String(c.name) }));
}

export function parseDrivers(json: Json, team: { id: string; name: string }): EntryDriver[] {
  return (json?.MRData?.DriverTable?.Drivers ?? []).map((d: Json) => ({
    id: String(d.driverId), name: `${d.givenName} ${d.familyName}`, number: d.permanentNumber ? Number(d.permanentNumber) : null,
    code: d.code ? String(d.code) : null, teamId: team.id, team: team.name,
  }));
}

/** The champions, once the season is over (position 1 in the final standings). */
export function parseChampion(json: Json, kind: 'driver' | 'constructor'): string | null {
  const list = json?.MRData?.StandingsTable?.StandingsLists?.[0];
  const rows: Json[] = kind === 'driver' ? list?.DriverStandings ?? [] : list?.ConstructorStandings ?? [];
  const p1 = rows.find((r) => String(r.position) === '1');
  return p1 ? String(kind === 'driver' ? p1.Driver?.driverId : p1.Constructor?.constructorId) : null;
}

/** Distinct race winners in a season's results (for "How many different winners?"). */
export function distinctWinners(json: Json): string[] {
  const races: Json[] = json?.MRData?.RaceTable?.Races ?? [];
  return [...new Set(races.map((r) => r.Results?.[0]?.Driver?.driverId).filter(Boolean))];
}

/**
 * The entry list from a race classification: exactly the drivers who raced, with the team they
 * raced for. (The "drivers per constructor" lists also include reserves and practice-only drivers.)
 */
export function parseEntryFromResults(json: Json): EntryDriver[] {
  const rows: Json[] = json?.MRData?.RaceTable?.Races?.[0]?.Results ?? [];
  return rows.map((r) => ({
    id: String(r.Driver?.driverId), name: `${r.Driver?.givenName} ${r.Driver?.familyName}`,
    number: r.Driver?.permanentNumber ? Number(r.Driver.permanentNumber) : r.number ? Number(r.number) : null,
    code: r.Driver?.code ? String(r.Driver.code) : null,
    teamId: String(r.Constructor?.constructorId), team: String(r.Constructor?.name ?? ''),
  }));
}

/** Who led at the end of one lap, from /{year}/{round}/laps/{lap}.json (null if the lap isn't there). */
export function parseLapLeader(json: Json | null): { lap: number; driverId: string } | null {
  const lap = json?.MRData?.RaceTable?.Races?.[0]?.Laps?.[0];
  const lead = (lap?.Timings ?? []).find((t: Json) => String(t.position) === '1');
  return lap && lead ? { lap: Number(lap.number), driverId: String(lead.driverId) } : null;
}
