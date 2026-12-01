/**
 * OUTSIDE LINE's second source. Each question's answers are worked out from the Jolpica history
 * database (every race since 1950) and compared with the hand-checked list. A question only goes
 * into the daily lap when the two agree exactly — the same rule the main game uses for results.
 *
 * `get(path)` fetches one Jolpica path with every page merged (see fetchAllPages); it's passed in
 * so this runs in the app's tests, a local script and the Autopilot alike.
 */
import type { BankQuestion, Check, Entity } from '../game/bankTypes.ts';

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

const fullName = (d: Json) => `${d?.givenName ?? ''} ${d?.familyName ?? ''}`.trim();
const races = (j: Json): Json[] => j?.MRData?.RaceTable?.Races ?? [];
const within = (season: number, from?: number, to?: number) => (from === undefined || season >= from) && (to === undefined || season <= to);

/** What the history database says, as raw names/ids (before matching to the bank's entities). */
export async function computeRaw(check: Check, get: Get, lastCompleteSeason: number): Promise<{ kind: 'driver' | 'team' | 'circuit'; names: string[] }> {
  switch (check.t) {
    case 'champions': {
      const lists: Json[] = (await get('/driverStandings/1.json'))?.MRData?.StandingsTable?.StandingsLists ?? [];
      const titles = new Map<string, number>();
      for (const l of lists) {
        if (Number(l.season) > lastCompleteSeason) continue; // a season still running has no champion yet
        const p1 = l.DriverStandings?.[0];
        if (!p1) continue;
        if (check.nationality && p1.Driver?.nationality !== check.nationality) continue;
        if (check.team && !(p1.Constructors ?? []).some((c: Json) => c.constructorId === check.team)) continue;
        titles.set(fullName(p1.Driver), (titles.get(fullName(p1.Driver)) ?? 0) + 1);
      }
      return { kind: 'driver', names: [...titles].filter(([, n]) => n >= (check.minTitles ?? 1)).map(([name]) => name) };
    }
    case 'constructor_champions': {
      const lists: Json[] = (await get('/constructorStandings/1.json'))?.MRData?.StandingsTable?.StandingsLists ?? [];
      return { kind: 'team', names: lists.filter((l) => Number(l.season) <= lastCompleteSeason && within(Number(l.season), check.from, check.to)).map((l) => l.ConstructorStandings?.[0]?.Constructor?.name).filter(Boolean) };
    }
    case 'season_winners':
      return { kind: 'driver', names: races(await get(`/${check.season}/results/1.json`)).map((r) => fullName(r.Results?.[0]?.Driver)) };
    case 'gp_winners': {
      const rs = races(await get(`/circuits/${check.circuit}/results/1.json`)).filter((r) => within(Number(r.season), check.from, check.to));
      return check.by === 'driver'
        ? { kind: 'driver', names: rs.map((r) => fullName(r.Results?.[0]?.Driver)) }
        : { kind: 'team', names: rs.map((r) => r.Results?.[0]?.Constructor?.name) };
    }
    case 'team_race_winners':
      return { kind: 'driver', names: races(await get(`/constructors/${check.team}/results/1.json`)).filter((r) => within(Number(r.season), check.from, check.to)).map((r) => fullName(r.Results?.[0]?.Driver)) };
    case 'nationality_winners':
      return { kind: 'driver', names: races(await get('/results/1.json')).filter((r) => within(Number(r.season), undefined, check.to)).map((r) => r.Results?.[0]?.Driver).filter((d) => d?.nationality === check.nationality).map(fullName) };
    case 'driver_teams':
      return { kind: 'team', names: races(await get(`/drivers/${check.driver}/results.json`)).filter((r) => within(Number(r.season), undefined, check.to)).map((r) => r.Results?.[0]?.Constructor?.name) };
    case 'calendar':
      return { kind: 'circuit', names: ((await get(`/${check.season}/circuits.json`))?.MRData?.CircuitTable?.Circuits ?? []).map((c: Json) => String(c.circuitId)) };
  }
}

/** A name from the database → one of the bank's entities (or null). */
export function matchEntity(kind: Entity['kind'], raw: string, entities: Entity[]): Entity | null {
  const pool = entities.filter((e) => e.kind === kind);
  if (kind === 'circuit') return pool.find((e) => e.jolpica === raw) ?? null;
  const n = norm(raw);
  if (kind === 'driver') return pool.find((e) => norm(e.name) === n || (e.aliases ?? []).map(norm).includes(n)) ?? null;
  // teams: "Lotus-Climax", "Brabham-Repco", "Alpine F1 Team" → the team (longest name that fits wins)
  const names = (e: Entity) => [e.name, ...(e.aliases ?? [])].map(norm);
  const hits = pool.flatMap((e) => names(e).filter((x) => n === x || n.startsWith(`${x} `)).map((x) => ({ e, len: x.length })));
  return hits.sort((a, b) => b.len - a.len)[0]?.e ?? null;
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
  return { key: q.key, ok: !missing.length && !extra.length && !unknown.length && computed.size > 0, missing, extra, unknown, nowConfirmed };
}

/** The last season whose results are final: last year until this year's last race is a week old. */
export function lastCompleteSeason(now: Date, thisSeasonFinalRaceEnd?: string | null): number {
  const y = now.getUTCFullYear();
  return thisSeasonFinalRaceEnd && now.getTime() > Date.parse(thisSeasonFinalRaceEnd) + 7 * 86_400_000 ? y : y - 1;
}
