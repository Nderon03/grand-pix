/**
 * OUTSIDE LINE's second source. Each question's answers are worked out from the Jolpica history
 * database (every race since 1950) and compared with the hand-checked list. A question only goes
 * into the daily lap when the two agree exactly — the same rule the main game uses for results.
 *
 * `get(path)` fetches one Jolpica path with every page merged (see fetchAllPages); it's passed in
 * so this runs in the app's tests, a local script and the Autopilot alike.
 */
import type { BankQuestion, Check, Entity, Season, Team } from '../game/bankTypes.ts';

/** Same rules as norm() in src/outsideline/logic.ts and ol_norm() in the database. */
export function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/^ ?the /, '').trim();
}

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Get = (path: string) => Promise<Json>;

/** Fetch every page of a Jolpica list (100 per page) and merge them into one response. */
export async function fetchAllPages(base: string, path: string, fetchJson: (url: string) => Promise<Json>): Promise<Json> {
  const sep = path.includes('?') ? '&' : '?';
  let offset = 0;
  let merged: Json | null = null;
  for (let guard = 0; guard < 40; guard++) {
    const page = await fetchJson(`${base}${path}${sep}limit=100&offset=${offset}`);
    const m = page?.MRData ?? {};
    if (!merged) merged = page;
    else {
      for (const [table, key] of [['RaceTable', 'Races'], ['StandingsTable', 'StandingsLists'], ['CircuitTable', 'Circuits'], ['ConstructorTable', 'Constructors'], ['DriverTable', 'Drivers']]) {
        if (m[table]?.[key]) merged.MRData[table][key].push(...m[table][key]);
      }
    }
    offset += 100;
    if (offset >= Number(m.total ?? 0)) break;
  }
  return merged ?? {};
}

/** Is this constructor id one of the team's (including its engine variants: 'brabham-repco' is Brabham)? */
export function isTeam(id: string | undefined, team: Team): boolean {
  if (!id) return false;
  return (Array.isArray(team) ? team : [team]).some((t) => id === t || id.startsWith(`${t}-`));
}
const teamIds = (team: Team) => (Array.isArray(team) ? team : [team]);

const fullName = (d: Json) => `${d?.givenName ?? ''} ${d?.familyName ?? ''}`.trim();
const races = (j: Json): Json[] => j?.MRData?.RaceTable?.Races ?? [];
const FIRST_SEASON = 1950;
const FIRST_CONSTRUCTORS = 1958;
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/** P1 in a season's final standings (Jolpica wants a season for standings, so we go year by year). */
async function standingsP1(get: Get, season: number, kind: 'driver' | 'constructor'): Promise<Json | null> {
  const j = await get(`/${season}/${kind === 'driver' ? 'driverStandings' : 'constructorStandings'}.json`);
  const rows: Json[] = j?.MRData?.StandingsTable?.StandingsLists?.[0]?.[kind === 'driver' ? 'DriverStandings' : 'ConstructorStandings'] ?? [];
  return rows.find((r) => String(r.position) === '1') ?? null;
}

/** Every race of a season with its winner (driver, team, circuit). */
async function winners(get: Get, season: number): Promise<{ driver: Json; constructor: Json; circuit: string }[]> {
  let rs: Json[];
  try {
    rs = races(await get(`/${season}/results/1.json`));
  } catch {
    rs = races(await get(`/${season}/results.json`)); // no position filter: take P1 ourselves
  }
  const out = new Map<string, { driver: Json; constructor: Json; circuit: string }>();
  for (const r of rs) {
    const win = (r.Results ?? []).find((x: Json) => String(x.position) === '1');
    if (win) out.set(`${r.season}-${r.round}`, { driver: win.Driver, constructor: win.Constructor, circuit: String(r.Circuit?.circuitId ?? '') });
  }
  return [...out.values()];
}

/** Winners over many seasons, one request at a time (the free API allows a few a second). */
async function winnersOver(get: Get, seasons: number[]) {
  const out: Awaited<ReturnType<typeof winners>> = [];
  for (const y of seasons) out.push(...(await winners(get, y)));
  return out;
}

/** What the history database says, as raw names/ids (before matching to the bank's entities). */
/** The year a check's season means: 'current' is the season after the last complete one. */
export const yearOf = (season: Season, lastCompleteSeason: number) => (season === 'current' ? lastCompleteSeason + 1 : season);

/** Is this a "this season so far" question, whose answers change after every race? */
export const isLive = (check: unknown) => (check as { season?: unknown } | null)?.season === 'current';

export async function computeRaw(check: Check, get: Get, lastCompleteSeason: number): Promise<{ kind: 'driver' | 'team' | 'circuit'; names: string[] }> {
  const S = 'season' in check ? yearOf(check.season, lastCompleteSeason) : 0;
  switch (check.t) {
    case 'champions': {
      const titles = new Map<string, number>();
      for (const y of range(check.from ?? FIRST_SEASON, Math.min(check.to ?? 9999, lastCompleteSeason))) {
        const p1 = await standingsP1(get, y, 'driver');
        if (!p1) continue;
        if (check.nationality && p1.Driver?.nationality !== check.nationality) continue;
        if (check.team && !(p1.Constructors ?? []).some((c: Json) => isTeam(c.constructorId, check.team!))) continue;
        titles.set(fullName(p1.Driver), (titles.get(fullName(p1.Driver)) ?? 0) + 1);
      }
      return { kind: 'driver', names: [...titles].filter(([, k]) => k >= (check.minTitles ?? 1) && k <= (check.maxTitles ?? 99)).map(([name]) => name) };
    }
    case 'constructor_champions': {
      const names: string[] = [];
      for (const y of range(Math.max(FIRST_CONSTRUCTORS, check.from ?? 0), Math.min(lastCompleteSeason, check.to ?? 9999))) {
        const p1 = await standingsP1(get, y, 'constructor');
        if (p1?.Constructor?.name) names.push(String(p1.Constructor.name));
      }
      return { kind: 'team', names };
    }
    case 'season_winners':
      return { kind: 'driver', names: (await winners(get, S)).map((w) => fullName(w.driver)) };
    case 'gp_winners': {
      const all = (await winnersOver(get, range(check.from, Math.min(check.to, lastCompleteSeason)))).filter((w) => w.circuit === check.circuit);
      return check.by === 'driver' ? { kind: 'driver', names: all.map((w) => fullName(w.driver)) } : { kind: 'team', names: all.map((w) => String(w.constructor?.name ?? '')) };
    }
    case 'team_race_winners': {
      const all = (await winnersOver(get, range(check.from ?? FIRST_SEASON, Math.min(check.to ?? 9999, lastCompleteSeason))));
      return { kind: 'driver', names: all.filter((w) => isTeam(w.constructor?.constructorId, check.team)).map((w) => fullName(w.driver)) };
    }
    case 'nationality_winners': {
      const all = (await winnersOver(get, range(FIRST_SEASON, Math.min(check.to ?? 9999, lastCompleteSeason))));
      return { kind: 'driver', names: all.filter((w) => w.driver?.nationality === check.nationality).map((w) => fullName(w.driver)) };
    }
    case 'driver_teams':
      return { kind: 'team', names: races(await get(`/drivers/${check.driver}/results.json`)).filter((r) => Number(r.season) <= Math.min(check.to ?? 9999, lastCompleteSeason)).flatMap((r) => (r.Results ?? []).map((x: Json) => x.Constructor?.name)) };
    case 'calendar':
      return { kind: 'circuit', names: ((await get(`/${S}/circuits.json`))?.MRData?.CircuitTable?.Circuits ?? []).map((c: Json) => String(c.circuitId)) };
    case 'season_podiums':
      return { kind: 'driver', names: (await finishers(get, `/${S}`, [1, 2, 3])).map((x) => fullName(x.driver)) };
    case 'season_poles':
      return { kind: 'driver', names: (await gridOnes(get, `/${S}`)).map((x) => fullName(x.driver)) };
    case 'gp_podiums':
      return { kind: 'driver', names: (await finishers(get, `/circuits/${check.circuit}`, [1, 2, 3])).filter((x) => x.season >= check.from && x.season <= Math.min(check.to, lastCompleteSeason)).map((x) => fullName(x.driver)) };
    case 'gp_poles':
      return { kind: 'driver', names: (await gridOnes(get, `/circuits/${check.circuit}`)).filter((x) => x.season >= check.from && x.season <= Math.min(check.to, lastCompleteSeason)).map((x) => fullName(x.driver)) };
    case 'team_podiums': {
      const names: string[] = [];
      for (const id of teamIds(check.team)) names.push(...(await finishers(get, `/constructors/${id}`, [1, 2, 3])).filter((x) => x.season >= (check.from ?? FIRST_SEASON) && x.season <= Math.min(check.to, lastCompleteSeason)).map((x) => fullName(x.driver)));
      return { kind: 'driver', names };
    }
    case 'team_drivers': {
      const names: string[] = [];
      for (const y of range(check.from, Math.min(check.to, lastCompleteSeason))) names.push(...(await raceDrivers(get, y, check.team)).map(fullName));
      return { kind: 'driver', names };
    }
    case 'teammates': {
      const mine = races(await get(`/drivers/${check.driver}/results.json`)).filter((r) => Number(r.season) <= Math.min(check.to, lastCompleteSeason));
      const stints = new Set(mine.flatMap((r) => (r.Results ?? []).map((x: Json) => `${r.season}|${x.Constructor?.constructorId}`)));
      const names: string[] = [];
      for (const st of [...stints].sort()) {
        const [y, team] = st.split('|');
        names.push(...(await raceDrivers(get, Number(y), team)).filter((d) => d.driverId !== check.driver).map(fullName));
      }
      return { kind: 'driver', names };
    }
    case 'both_teams': {
      // the team lists include practice-only drivers, so each candidate must have RACED for both
      const driversFor = async (t: Team) => (await Promise.all(teamIds(t).map((id) => get(`/constructors/${id}/drivers.json`)))).flatMap(driversOf);
      const [a, b] = await Promise.all(check.teams.map(driversFor));
      const inB = new Set(b.map((d) => d.driverId));
      const raced = async (driver: string, t: Team) => {
        for (const id of teamIds(t)) if (races(await get(`/drivers/${driver}/constructors/${id}/results.json`)).length) return true;
        return false;
      };
      const names: string[] = [];
      for (const d of new Map(a.filter((d) => inB.has(d.driverId)).map((d) => [d.driverId, d])).values()) {
        if ((await raced(d.driverId, check.teams[0])) && (await raced(d.driverId, check.teams[1]))) names.push(fullName(d));
      }
      return { kind: 'driver', names };
    }
    case 'career': {
      const rows = check.stat === 'poles' ? await gridOnes(get, '') : await finishers(get, '', check.stat === 'wins' ? [1] : [1, 2, 3]);
      const count = new Map<string, { driver: Json; n: number }>();
      for (const x of rows) {
        if (x.season > Math.min(check.to, lastCompleteSeason)) continue;
        if (check.nationality && x.driver?.nationality !== check.nationality) continue;
        const k = String(x.driver?.driverId);
        count.set(k, { driver: x.driver, n: (count.get(k)?.n ?? 0) + 1 });
      }
      let champs = new Set<string>();
      if (check.noTitle) {
        for (const y of range(FIRST_SEASON, Math.min(check.to, lastCompleteSeason))) {
          const p1 = await standingsP1(get, y, 'driver');
          if (p1) champs.add(String(p1.Driver?.driverId));
        }
      } else champs = new Set();
      let winners = new Set<string>();
      if (check.noWin) winners = new Set((await finishers(get, '', [1])).filter((x) => x.season <= Math.min(check.to, lastCompleteSeason)).map((x) => String(x.driver?.driverId)));
      return { kind: 'driver', names: [...count.values()].filter((c) => c.n >= check.min && (check.max === undefined || c.n <= check.max) && !champs.has(String(c.driver?.driverId)) && !winners.has(String(c.driver?.driverId))).map((c) => fullName(c.driver)) };
    }
    case 'first_win': {
      const wins = (await finishers(get, '', [1])).filter((x) => x.season <= Math.min(check.to, lastCompleteSeason));
      const first = new Map<string, { driver: Json; season: number }>();
      for (const x of wins.sort((p, q) => p.season - q.season || p.round - q.round)) if (!first.has(String(x.driver?.driverId))) first.set(String(x.driver?.driverId), x);
      return { kind: 'driver', names: [...first.values()].filter((x) => x.season >= check.from).map((x) => fullName(x.driver)) };
    }
    case 'runner_up': {
      const names: string[] = [];
      for (const y of range(check.from, Math.min(check.to, lastCompleteSeason))) {
        const j = await get(`/${y}/driverStandings.json`);
        const rows: Json[] = j?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings ?? [];
        const p2 = rows.find((r) => String(r.position) === '2');
        if (p2) names.push(fullName(p2.Driver));
      }
      return { kind: 'driver', names };
    }
    case 'winning_teams':
      return { kind: 'team', names: (await finishers(get, '', [1])).filter((x) => x.season >= check.from && x.season <= Math.min(check.to, lastCompleteSeason)).map((x) => String(x.constructor?.name ?? '')) };
  }
}

const driversOf = (j: Json): Json[] => j?.MRData?.DriverTable?.Drivers ?? [];

/**
 * Who RACED for a team in a season (from race results). The database's team driver lists also hold
 * practice-only drivers (young drivers in Friday practice), who were never anyone's teammate.
 */
async function raceDrivers(get: Get, season: number, team: string): Promise<Json[]> {
  const out = new Map<string, Json>();
  for (const r of races(await get(`/${season}/constructors/${team}/results.json`))) for (const x of r.Results ?? []) out.set(String(x.Driver?.driverId), x.Driver);
  return [...out.values()];
}

/** Everyone who finished in these positions, from one list (`prefix` '' = all time, '/2025', '/circuits/monaco', '/constructors/ferrari'). */
async function finishers(get: Get, prefix: string, positions: number[]) {
  const out: { season: number; round: number; driver: Json; constructor: Json }[] = [];
  for (const p of positions) {
    for (const r of races(await get(`${prefix}/results/${p}.json`))) {
      for (const x of r.Results ?? []) if (String(x.position) === String(p)) out.push({ season: Number(r.season), round: Number(r.round), driver: x.Driver, constructor: x.Constructor });
    }
  }
  return out;
}

/** Everyone who started from pole (first on the grid). */
async function gridOnes(get: Get, prefix: string) {
  const out: { season: number; round: number; driver: Json }[] = [];
  for (const r of races(await get(`${prefix}/grid/1/results.json`))) {
    for (const x of r.Results ?? []) if (String(x.grid) === '1') out.push({ season: Number(r.season), round: Number(r.round), driver: x.Driver });
  }
  return out;
}

/** A name from the database → one of the bank's entities (or null). */
export function matchEntity(kind: Entity['kind'], raw: string, entities: Entity[]): Entity | null {
  const pool = entities.filter((e) => e.kind === kind);
  if (kind === 'circuit') return pool.find((e) => e.jolpica === raw) ?? null;
  const n = norm(raw);
  if (kind === 'driver') {
    const exact = pool.find((e) => norm(e.name) === n || (e.aliases ?? []).map(norm).includes(n));
    if (exact) return exact;
    // the database sometimes drops middle names ("Juan Fangio" for Juan Manuel Fangio): same first
    // and last name counts, but only when exactly one driver in the bank fits
    const w = n.split(' ');
    if (w.length < 2) return null;
    const fits = pool.filter((e) => [e.name, ...(e.aliases ?? [])].map(norm).some((x) => {
      const v = x.split(' ');
      return v.length > 2 && v[0] === w[0] && v[v.length - 1] === w[w.length - 1];
    }));
    return fits.length === 1 ? fits[0] : null;
  }
  // teams: "Lotus-Climax", "Brabham-Repco", "Alpine F1 Team" → the team (longest name that fits wins)
  const names = (e: Entity) => [e.name, ...(e.aliases ?? [])].map(norm);
  const hits = pool.flatMap((e) => names(e).filter((x) => n === x || n.startsWith(`${x} `)).map((x) => ({ e, len: x.length })));
  return hits.sort((a, b) => b.len - a.len)[0]?.e ?? null;
}

/**
 * Which bank questions to check on this run, most urgent first: never checked, then any that FAILED
 * last time (re-checked every run, so a fix shows up as soon as you press Run now — the history
 * pages are cached, so this costs next to nothing), then any not checked for six days.
 */
export function dueForCheck<T extends { check?: unknown; active?: boolean | null; verified_at?: string | null }>(rows: T[], now: number): T[] {
  const WEEK = 6 * 86_400_000;
  const DAY = 20 * 3_600_000; // "this season so far" questions: after every race
  const rank = (q: T) => (!q.verified_at ? 0 : q.active === false ? 1 : 2);
  return rows
    .filter((q) => q.check && (!q.verified_at || q.active === false || now - Date.parse(q.verified_at) > (isLive(q.check) ? DAY : WEEK)))
    .sort((a, b) => rank(a) - rank(b) || (a.verified_at ? Date.parse(a.verified_at) : 0) - (b.verified_at ? Date.parse(b.verified_at) : 0));
}

export interface Verdict {
  key: string;
  ok: boolean;
  /** right per the database, missing from the hand-checked list */
  missing: string[];
  /** in the hand-checked list, not right per the database */
  extra: string[];
  /** names the database gave that the bank has no entity for */
  unknown: string[];
  /** pending answers the database now has — the `pending` note can be removed */
  nowConfirmed: string[];
  /** every answer the database gives, as bank ids (names it doesn't know are in `unknown`) */
  computed: string[];
  kind: Entity['kind'];
}

export async function verifyQuestion(q: BankQuestion, entities: Entity[], get: Get, lastCompleteSeason: number): Promise<Verdict> {
  const raw = await computeRaw(q.check, get, lastCompleteSeason);
  const unknown: string[] = [];
  const computed = new Set<string>();
  for (const name of new Set(raw.names.filter(Boolean))) {
    const e = matchEntity(raw.kind, name, entities);
    if (e) computed.add(e.id);
    else unknown.push(name);
  }
  const pending = new Set(q.pending ?? []);
  const curated = new Set(q.answers.filter((a) => !pending.has(a)));
  const missing = [...computed].filter((id) => !curated.has(id) && !pending.has(id));
  const extra = [...curated].filter((id) => !computed.has(id));
  const nowConfirmed = [...pending].filter((id) => computed.has(id));
  return { key: q.key, ok: !missing.length && !extra.length && !unknown.length && computed.size > 0, missing, extra, unknown, nowConfirmed, computed: [...computed], kind: raw.kind };
}

/** The last season whose results are final: last year until this year's last race is a week old. */
export function lastCompleteSeason(now: Date, thisSeasonFinalRaceEnd?: string | null): number {
  const y = now.getUTCFullYear();
  return thisSeasonFinalRaceEnd && now.getTime() > Date.parse(thisSeasonFinalRaceEnd) + 7 * 86_400_000 ? y : y - 1;
}

export const slug = (s: string) => norm(s).replace(/ /g, '_').slice(0, 40);

/**
 * A new bank entity for a name the history database gave (a new driver, team or circuit), with an
 * id no other entity has. Teams lose " F1 Team" and engine suffixes ("Lotus-Climax" → "Lotus");
 * circuits answer to their town too, unless another circuit already does.
 */
export function newEntity(kind: Entity['kind'], raw: string, entities: Entity[], fame: number, circuit?: Json): Entity {
  const ids = new Set(entities.map((e) => e.id));
  const uniqueId = (base: string) => { let id = base || kind; let k = 2; while (ids.has(id)) id = `${base}_${k++}`; return id; };
  if (kind === 'driver') return { id: uniqueId(slug(raw)), kind, name: raw, fame, aliases: [] };
  if (kind === 'team') {
    const name = raw.replace(/ F1 Team$/i, '').replace(/-[A-Z][\w ]*$/, '').trim() || raw;
    return { id: uniqueId(slug(name)), kind, name, fame, aliases: name === raw ? [] : [norm(raw)] };
  }
  const name = String(circuit?.circuitName ?? raw);
  const taken = new Set(entities.filter((x) => x.kind === 'circuit').flatMap((x) => [norm(x.name), ...(x.aliases ?? []).map(norm)]));
  const aliases = [circuit?.Location?.locality].filter(Boolean).map((x) => norm(String(x))).filter((a) => !taken.has(a));
  return { id: uniqueId(slug(raw)), kind, name, fame, aliases, jolpica: raw };
}
