/**
 * Reads a real, finished race weekend from both results sources and prints how GRAND PIX would
 * answer every question — the check to run before trusting the Autopilot with a live weekend.
 *
 *   npm run check:sources              (the most recent round that has been raced)
 *   npm run check:sources -- 2026 22   (any season and round that has finished)
 *
 * Needs internet access to api.jolpi.ca and api.openf1.org. Writes nothing anywhere.
 */
import { JOLPICA, parseEntryFromResults, parseQualifying, parseRaceResults, parseSchedule } from './sources-lib';
import { OPENF1, driverMap, sectionOf, sessionData } from '../supabase/functions/_shared/auto/openf1';
import { answerFor, type WeekendData } from '../supabase/functions/_shared/game/rules';
import { resolveQuestion } from '../supabase/functions/_shared/game/consensus';
import { buildWeekendCard } from '../supabase/functions/_shared/game/templates';
import type { Section } from '../supabase/functions/_shared/game/types';

const args = process.argv.slice(2).map(Number);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Polite fetch: free APIs allow a few requests a second, so space them out and retry when told to wait. */
const get = async (url: string) => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await sleep(350);
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'GrandPix-check/1.0' } });
    } catch (e) {
      if (attempt === 5) throw new Error(`Can't reach ${new URL(url).host} — check your internet connection (${(e as Error).message})`);
      await sleep(2000 * attempt);
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 404 && url.includes('openf1')) return []; // OpenF1: no rows yet
    if (res.status === 429 || res.status >= 500) { console.log(`  (${new URL(url).host} said wait — retrying in ${2 * attempt}s)`); await sleep(2000 * attempt); continue; }
    throw new Error(`${new URL(url).host} answered HTTP ${res.status} for ${url}`);
  }
  throw new Error(`${url} is still busy after 5 tries — wait a minute and run it again`);
};

(async () => {
  const year = args[0] || new Date().getUTCFullYear();
  const calendar = parseSchedule(await get(`${JOLPICA}/${year}.json`));
  const raced = calendar.filter((w) => Date.parse(w.sessions.at(-1)!.end) < Date.now());
  const round = args[1] || raced.at(-1)?.round || 1;
  const weekend = calendar.find((w) => w.round === round);
  if (!weekend) throw new Error(`No round ${round} in ${year}`);
  if (Date.parse(weekend.sessions.at(-1)!.end) > Date.now()) {
    throw new Error(`${weekend.name} (round ${round}) hasn't been raced yet — try a finished round, e.g. npm run check:sources -- ${year} ${raced.at(-1)?.round ?? 1}`);
  }
  console.log(`\n${weekend.name} ${year} (round ${round})${weekend.sprint ? ' — sprint weekend' : ''}\n`);
  const entries = parseEntryFromResults(await get(`${JOLPICA}/${year}/${round}/results.json`));
  console.log(`Entry list: ${entries.length} drivers in ${new Set(entries.map((e) => e.teamId)).size} teams`);

  const jolpica: WeekendData = {
    qualifying: { classification: parseQualifying(await get(`${JOLPICA}/${year}/${round}/qualifying.json`)) },
    race: { classification: parseRaceResults(await get(`${JOLPICA}/${year}/${round}/results.json`)) },
  };
  if (weekend.sprint) jolpica.sprint = { classification: parseRaceResults(await get(`${JOLPICA}/${year}/${round}/sprint.json`), 'SprintResults') };

  const openf1: WeekendData = {};
  const sessions = (await get(`${OPENF1}/sessions?year=${year}`)) as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  for (const s of weekend.sessions) {
    const hit = sessions.find((x) => sectionOf(String(x.session_name)) === s.kind && Math.abs(Date.parse(x.date_start) - Date.parse(s.start)) < 6 * 3_600_000);
    if (!hit) { console.log(`OpenF1: no ${s.kind} session found`); continue; }
    const key = hit.session_key;
    const drivers = driverMap(await get(`${OPENF1}/drivers?session_key=${key}`), entries);
    const race = s.kind === 'race' || s.kind === 'sprint';
    openf1[s.kind as Section] = sessionData(s.kind, {
      drivers,
      results: await get(`${OPENF1}/session_result?session_key=${key}`),
      grid: race ? await get(`${OPENF1}/starting_grid?session_key=${key}`) : undefined,
      laps: race ? await get(`${OPENF1}/laps?session_key=${key}`) : undefined,
      raceControl: race ? await get(`${OPENF1}/race_control?session_key=${key}`) : undefined,
      stints: race ? await get(`${OPENF1}/stints?session_key=${key}`) : undefined,
    });
    console.log(`OpenF1 ${s.kind}: session ${key}, ${drivers.size} cars matched, ${openf1[s.kind as Section]?.classification?.length ?? 0} classified`);
  }

  const card = buildWeekendCard({
    name: weekend.name, sprint: weekend.sprint, drivers: entries.map((e) => ({ id: e.id, name: e.name, teamId: e.teamId })),
    teams: [...new Map(entries.map((e) => [e.teamId, { id: e.teamId, name: e.team }])).values()],
    teammateBattles: [], q3Watch: [], q1Watch: [], topTenWatch: [],
  });
  const teamOf = (id: string) => entries.find((e) => e.id === id)?.teamId;
  const label = (q: (typeof card)[number], a: string[] | 'void' | null) => (a === null ? '—' : a === 'void' ? 'void' : a.map((k) => q.options.find((o) => o.key === k)?.label ?? k).join(', '));
  console.log(`\n${'QUESTION'.padEnd(46)} ${'OPENF1'.padEnd(24)} ${'JOLPICA'.padEnd(24)} RESULT`);
  for (const q of card) {
    const a = answerFor(q, openf1, teamOf);
    const b = answerFor(q, jolpica, teamOf);
    const res = resolveQuestion(
      { id: q.key, optionIds: q.options.map((o) => o.key), adminConfirmOnly: q.adminConfirmOnly, multiCorrect: q.multiCorrect, ordered: q.ordered, minSources: q.minSources },
      [{ questionId: q.key, source: 'openf1', answer: a, createdAt: '1' }, ...(b !== null || jolpica[q.section]?.classification ? [{ questionId: q.key, source: 'jolpica', answer: b, createdAt: '1' }] : [])],
    );
    const verdict = res.state === 'settled' ? `✓ ${label(q, res.correctOptionIds)}` : res.state === 'void' ? 'void' : `→ admin: ${'reason' in res ? res.reason : ''}`;
    console.log(`${`[${q.section}] ${q.prompt}`.slice(0, 45).padEnd(46)} ${label(q, a).slice(0, 23).padEnd(24)} ${label(q, b).slice(0, 23).padEnd(24)} ${verdict}`);
  }
  console.log('\nCompare these with the real results. Anything wrong or "→ admin" that should have settled: tell Claude which line.\n');
})().catch((e) => { console.error(`\nStopped: ${(e as Error).message}\n`); process.exit(1); });
