/** Small helpers for scripts/check-sources.ts (plain Node, no Supabase). */
import { JOLPICA, parseConstructors, parseDrivers, type EntryDriver } from '../supabase/functions/_shared/auto/jolpica';

export { JOLPICA, parseEntryFromResults, parseQualifying, parseRaceResults, parseSchedule } from '../supabase/functions/_shared/auto/jolpica';

export async function fetchEntry(year: number, get: (url: string) => Promise<unknown>): Promise<EntryDriver[]> {
  const teams = parseConstructors(await get(`${JOLPICA}/${year}/constructors.json`) as never);
  const out: EntryDriver[] = [];
  for (const t of teams) out.push(...parseDrivers(await get(`${JOLPICA}/${year}/constructors/${t.id}/drivers.json`) as never, t));
  return out;
}
