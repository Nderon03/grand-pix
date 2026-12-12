// Server-side I/O for the autopilot Edge Function (Deno). Every decision is made by the pure,
// tested code in ./game and ./auto; this file only fetches, reads and writes.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { circuitLocation, forecastUrl, rainChance } from './auto/weather.ts';
import { JOLPICA, distinctWinners, parseEntryFromResults, parseChampion, parseConstructors, parseDrivers, parseLapLeader, parseQualifying, parseRaceResults, parseSchedule, type EntryDriver, type PlannedWeekend } from './auto/jolpica.ts';
import { OPENF1, driverMap, sectionOf, sessionData } from './auto/openf1.ts';
import { F1_FASTEST, F1_GRID, F1_PAGE, f1Drivers, formula1Session, linkFor, pageUrl, raceLinks, readTable, seasonUrl } from './auto/formula1.ts';
import { F1_NEWS, driverOfTheDay, parseFeed } from './auto/f1news.ts';
import { bestMove, moveLine, withRound, type GroupTotals } from './auto/movement.ts';
import { MESSAGES, cardDue, changedReports, collectDue, recheckDue, reminderDue, watchLists, type Form } from './auto/plan.ts';
import { LIVE_LAP, buildSeasonQuestions, buildWeekendCard, scoringSection } from './game/templates.ts';
import { dueForCheck, fetchAllPages, isLive, lastCompleteSeason, newEntity, verifyQuestion } from './auto/verify.ts';
import type { BankQuestion, Entity } from './game/bankTypes.ts';
import { reportsFromSource, settleSection, type StoredQuestion } from './game/settle.ts';
import { scoreCard } from './game/scoring.ts';
import type { ResultReport } from './game/consensus.ts';
import { sourceCovers, type WeekendData } from './game/rules.ts';
import { SECTION_LABEL, type QuestionDef, type Section } from './game/types.ts';

export const UA = 'GrandPixBot/0.1 (+fan prediction game; reads published timing data)';
const NIL = '00000000-0000-0000-0000-000000000000';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = SupabaseClient<any, any, any>;
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function fetchJson(url: string, timeoutMs = 20_000): Promise<Row> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}
/** A web page as text (formula1.com's results pages). */
export async function fetchText(url: string, timeoutMs = 20_000): Promise<string> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

/**
 * formula1.com's "{id}/{slug}" for a round. Its season page lists every round in calendar order;
 * it's only used when it lists exactly as many rounds as our calendar.
 */
export async function formula1Link(db: Db, weekend: Row, year: number): Promise<string | null> {
  const { count } = await db.from('weekends').select('id', { count: 'exact', head: true }).eq('season_id', weekend.season_id);
  if (!count) return null;
  return linkFor(raceLinks(await fetchText(seasonUrl(year)), year), weekend.round, count);
}

/** OpenF1 lists. OpenF1 answers 404 when a query has no rows yet (a session not run) — that's an empty list, not an error. */
// OpenF1 allows 3 requests a second: space ours out (one every 400 ms) and, if it still says
// "too many", wait and try again rather than lose the whole source for this run.
let nextOpenF1 = 0;
const OPENF1_GAP_MS = 400;
async function openf1Turn() {
  const now = Date.now();
  const at = Math.max(now, nextOpenF1);
  nextOpenF1 = at + OPENF1_GAP_MS;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}
const list = async (url: string): Promise<Row[]> => {
  for (let attempt = 0; ; attempt++) {
    await openf1Turn();
    try {
      return (await fetchJson(url)) as unknown as Row[];
    } catch (e) {
      const msg = (e as Error).message;
      if (/HTTP 404/.test(msg)) return [];
      if (/HTTP 429/.test(msg) && attempt < 2) { await new Promise((r) => setTimeout(r, 1500)); continue; }
      throw e;
    }
  }
};

/** Run a step at most once (notifications, admin alerts). */
export async function once(db: Db, key: string): Promise<boolean> {
  const { error } = await db.from('notification_log').insert({ key });
  return !error;
}

/** Expo push, in batches. Notifications never contain results. */
export async function push(tokens: string[], msg: { title: string; body: string }, data: Record<string, string> = {}) {
  const valid = [...new Set(tokens.filter((t) => t?.startsWith('ExponentPushToken')))];
  for (let i = 0; i < valid.length; i += 100) {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(valid.slice(i, i + 100).map((to) => ({ to, sound: 'default', ...msg, data }))),
    }).catch(() => {});
  }
}

async function tokensFor(db: Db, userIds: string[] | null): Promise<string[]> {
  let q = db.from('profiles').select('id, push_token').not('push_token', 'is', null);
  if (userIds) q = q.in('id', userIds.length ? userIds : [NIL]);
  const { data } = await q;
  return (data ?? []).map((p) => p.push_token as string);
}

/** A race not settled this long after the scheduled end tells the admin. */
export const RACE_ALERT_HOURS = 4;

export async function notifyAdminsOnce(db: Db, key: string, title: string, body: string) {
  if (!(await once(db, key))) return;
  const { data } = await db.from('profiles').select('push_token').eq('is_admin', true).not('push_token', 'is', null);
  await push((data ?? []).map((p) => p.push_token as string), { title, body });
}

// ── calendar and entry list ─────────────────────────────────────────────────────────────────
export async function syncCalendar(db: Db, year: number, now: number, log: string[]): Promise<PlannedWeekend[]> {
  const plan = parseSchedule(await fetchJson(`${JOLPICA}/${year}.json`));
  if (!plan.length) { log.push(`calendar ${year}: not published yet`); return []; }
  const first = plan[0].sessions[0].start;
  const last = plan[plan.length - 1].sessions.at(-1)!.end;
  const { data: season } = await db.from('seasons')
    .upsert({ year, name: String(year), starts_at: first, ends_at: new Date(Date.parse(last) + 86_400_000).toISOString() }, { onConflict: 'year' })
    .select('id').single();
  for (const w of plan) {
    const { data: wk } = await db.from('weekends')
      .upsert({ season_id: season!.id, round: w.round, name: w.name, circuit: w.circuit, sprint: w.sprint, auto_key: `${year}-${w.round}` }, { onConflict: 'auto_key', ignoreDuplicates: false })
      .select('id, status').single();
    const { data: existing } = await db.from('sessions').select('*').eq('weekend_id', wk!.id);
    for (const s of w.sessions) {
      const cur = (existing ?? []).find((x) => x.kind === s.kind);
      if (!cur) {
        await db.from('sessions').insert({ weekend_id: wk!.id, kind: s.kind, scheduled_start: s.start, ends_at: s.end });
      // compare as times: the database says …+00:00, the calendar …000Z — the same moment
      } else if (Date.parse(cur.scheduled_start) !== Date.parse(s.start) && Date.parse(cur.locks_at) > now && Date.parse(s.start) > now) {
        // a timetable change published ahead of time (not a delay on the day): follow it
        await db.from('sessions').update({ scheduled_start: s.start, ends_at: s.end }).eq('id', cur.id);
        log.push(`R${w.round} ${s.kind}: moved to ${s.start}`);
      }
    }
  }
  log.push(`calendar ${year}: ${plan.length} rounds`);
  return plan;
}

/**
 * The entry list for a weekend: who raced the most recent round of this season (the drivers per
 * constructor list also has reserves and practice-only drivers). Before round 1, the season's
 * constructor lists are all there is.
 */
export async function fetchEntryList(year: number, beforeRound = 99): Promise<EntryDriver[]> {
  for (let r = Math.min(beforeRound - 1, 30); r >= Math.max(1, beforeRound - 4); r--) {
    const raced = parseEntryFromResults(await fetchJson(`${JOLPICA}/${year}/${r}/results.json`).catch(() => ({})));
    if (raced.length) return raced;
  }
  const teams = parseConstructors(await fetchJson(`${JOLPICA}/${year}/constructors.json`));
  const out: EntryDriver[] = [];
  for (const t of teams) out.push(...parseDrivers(await fetchJson(`${JOLPICA}/${year}/constructors/${t.id}/drivers.json`), t));
  return out;
}

export async function syncEntries(db: Db, weekendId: string, entries: EntryDriver[]) {
  if (!entries.length) return;
  const teams = [...new Map(entries.map((e) => [e.teamId, { id: e.teamId, name: e.team }])).values()];
  await db.from('teams').upsert(teams, { onConflict: 'id' });
  await db.from('drivers').upsert(entries.map((e) => ({ id: e.id, name: e.name, number: e.number, code: e.code })), { onConflict: 'id' });
  await db.from('weekend_entries').delete().eq('weekend_id', weekendId);
  await db.from('weekend_entries').insert(entries.map((e) => ({ weekend_id: weekendId, driver_id: e.id, team_id: e.teamId })));
}

/** Average qualifying and race positions over the last three rounds (for the watch questions). */
export async function recentForm(year: number, beforeRound: number): Promise<Map<string, Form>> {
  const form = new Map<string, Form>();
  for (let r = Math.max(1, beforeRound - 3); r < beforeRound; r++) {
    const quali = parseQualifying(await fetchJson(`${JOLPICA}/${year}/${r}/qualifying.json`).catch(() => ({}))) ?? [];
    const race = parseRaceResults(await fetchJson(`${JOLPICA}/${year}/${r}/results.json`).catch(() => ({}))) ?? [];
    for (const x of quali) form.set(x.driverId, { quali: [...(form.get(x.driverId)?.quali ?? []), x.position], race: form.get(x.driverId)?.race ?? [] });
    for (const x of race) form.set(x.driverId, { quali: form.get(x.driverId)?.quali ?? [], race: [...(form.get(x.driverId)?.race ?? []), x.position] });
  }
  return form;
}

// ── cards ─────────────────────────────────────────────────────────────────────────────────────
export async function buildCardIfDue(db: Db, weekend: Row, entries: EntryDriver[], year: number, now: number, log: string[]) {
  const { data: sessions } = await db.from('sessions').select('*').eq('weekend_id', weekend.id).order('scheduled_start');
  if (!sessions?.length || !cardDue(sessions[0].scheduled_start, now)) return;
  const { count } = await db.from('questions').select('id', { count: 'exact', head: true }).eq('weekend_id', weekend.id);
  if (count) return;
  await syncEntries(db, weekend.id, entries);
  const form = await recentForm(year, weekend.round);
  const watch = watchLists(entries.map((e) => ({ id: e.id, teamId: e.teamId })), form, weekend.round);
  // the race-day forecast prices the wet-tyres question (no forecast: the usual odds)
  const race = sessions.find((s) => s.kind === 'race');
  let rain: number | null = null;
  try {
    const loc = race ? circuitLocation(await fetchJson(`${JOLPICA}/${year}/${weekend.round}.json`)) : null;
    if (loc && race) rain = rainChance(await fetchJson(forecastUrl(loc.lat, loc.lon, race.scheduled_start)), race.scheduled_start);
  } catch { /* forecast unavailable */ }
  const defs = buildWeekendCard({
    name: weekend.name, sprint: weekend.sprint, ...watch, rainChance: rain,
    drivers: entries.map((e) => ({ id: e.id, name: e.name, teamId: e.teamId })),
    teams: [...new Map(entries.map((e) => [e.teamId, { id: e.teamId, name: e.team }])).values()],
  });
  const sid = (k: Section) => sessions.find((s) => s.kind === k)?.id;
  for (const [sort, def] of defs.entries()) {
    if (!sid(def.section) || !sid(scoringSection(def))) continue;
    const { data: q, error } = await db.from('questions').insert({
      weekend_id: weekend.id, session_id: sid(def.section), scored_session_id: sid(scoringSection(def)), key: def.key, kind: def.kind, prompt: def.prompt, sort,
      pushable: def.pushable, admin_confirm_only: def.adminConfirmOnly, min_sources: def.minSources, multi_correct: !!def.multiCorrect,
      picks_allowed: def.picks ?? 1, ordered: !!def.ordered, order_bonus: def.orderBonus ?? 0, slot_bonus: def.slotBonus ?? 0, about: def.about ?? [], is_weekend: !!def.weekend,
      live_offset_min: def.live?.offsetMin ?? null, live_length_min: def.live?.lengthMin ?? null,
    }).select('id').single();
    if (error) throw new Error(`card ${weekend.name}: ${error.message}`);
    await db.from('options').insert(def.options.map((o, i) => ({ question_id: q!.id, key: o.key, label: o.label, points: o.points, push_penalty: o.pushPenalty, sort: i })));
  }
  await db.from('weekends').update({ status: 'published' }).eq('id', weekend.id);
  log.push(`R${weekend.round} ${weekend.name}: card built (${defs.length} questions${rain != null ? `, ${Math.round(rain * 100)}% rain forecast` : ''}) and published`);
  if (await once(db, `new-card:${weekend.id}`)) await push(await tokensFor(db, null), MESSAGES.newCard(weekend.name), { weekend: weekend.id });
}

export async function ensureSeasonPicks(db: Db, seasonId: string, year: number, entries: EntryDriver[], firstRaceStart: string, now: number, log: string[]) {
  if (now >= Date.parse(firstRaceStart) || !entries.length) return;
  const { count } = await db.from('season_questions').select('id', { count: 'exact', head: true }).eq('season_id', seasonId);
  if (count) return;
  const defs = buildSeasonQuestions(entries.map((e) => ({ id: e.id, name: e.name, teamId: e.teamId })), [...new Map(entries.map((e) => [e.teamId, { id: e.teamId, name: e.team }])).values()]);
  for (const [sort, def] of defs.entries()) {
    const { data: q } = await db.from('season_questions').insert({ season_id: seasonId, key: def.key, kind: def.kind, prompt: def.prompt, sort, opens_at: new Date(now).toISOString(), locks_at: firstRaceStart }).select('id').single();
    await db.from('season_options').insert(def.options.map((o, i) => ({ question_id: q!.id, key: o.key, label: o.label, points: o.points, sort: i })));
  }
  log.push(`${year}: season picks opened`);
  if (await once(db, `season-open:${seasonId}`)) await push(await tokensFor(db, null), MESSAGES.seasonOpen(year));
}

// ── reminders ─────────────────────────────────────────────────────────────────────────────────
/** Before lights out: the live call is about to open (the Autopilot runs every 15 minutes, so tell people early). */
export async function liveCallSoon(db: Db, weekend: Row, session: Row, now: number) {
  if (session.kind !== 'race' || session.cancelled) return;
  const start = Date.parse(session.moved_start ?? session.scheduled_start);
  const mins = Math.round((start - now) / 60_000);
  if (mins <= 0 || mins > 16) return;
  const { count } = await db.from('questions').select('id', { count: 'exact', head: true }).eq('session_id', session.id).not('live_length_min', 'is', null);
  if (!count || !(await once(db, `live-soon:${session.id}`))) return;
  await push(await tokensFor(db, null), MESSAGES.liveSoon(weekend.name, mins), { weekend: weekend.id });
}

export async function remind(db: Db, weekend: Row, session: Row, now: number) {
  if (!reminderDue(session.locks_at, now)) return;
  const { data: qs } = await db.from('questions').select('id, picks_allowed').eq('session_id', session.id).eq('status', 'open').is('live_length_min', null);
  const needed = (qs ?? []).reduce((n, q) => n + q.picks_allowed, 0);
  if (!needed) return;
  const [{ data: profiles }, { data: confirmed }, { data: picks }] = await Promise.all([
    db.from('profiles').select('id, push_token').not('push_token', 'is', null),
    db.from('pick_confirmations').select('user_id').eq('session_id', session.id),
    db.from('picks').select('user_id').eq('session_id', session.id),
  ]);
  const done = new Set((confirmed ?? []).map((c) => c.user_id));
  for (const p of profiles ?? []) {
    if (done.has(p.id) || !(await once(db, `remind:${session.id}:${p.id}`))) continue;
    const made = (picks ?? []).filter((x) => x.user_id === p.id).length;
    await push([p.push_token], MESSAGES.reminder(SECTION_LABEL[session.kind as Section], Math.max(0, needed - made)), { weekend: weekend.id });
  }
}

// ── results ───────────────────────────────────────────────────────────────────────────────────
/** A stored question back to the engine's definition. */
export function defFromRow(q: Row, options: Row[], sessions: Row[]): StoredQuestion {
  const kindOf = (id: string) => sessions.find((s) => s.id === id)?.kind as Section;
  const def: QuestionDef = {
    key: q.key, section: kindOf(q.session_id), kind: q.kind, prompt: q.prompt, pushable: q.pushable, adminConfirmOnly: q.admin_confirm_only,
    minSources: q.min_sources, multiCorrect: q.multi_correct, picks: q.picks_allowed, ordered: q.ordered, orderBonus: q.order_bonus, slotBonus: q.slot_bonus ?? 0,
    about: q.about, weekend: q.is_weekend, scoredWith: q.scored_session_id !== q.session_id ? kindOf(q.scored_session_id) : undefined,
    options: options.sort((a, b) => a.sort - b.sort).map((o) => ({ key: o.key, label: o.label, points: o.points, pushPenalty: o.push_penalty })),
    live: q.live_length_min != null ? { offsetMin: q.live_offset_min ?? 0, lengthMin: q.live_length_min } : undefined,
  };
  const session = sessions.find((s) => s.id === q.session_id)!;
  // a live call counts if it was made before its window closed (not the section's lock)
  const locksAt = def.live
    ? new Date(Date.parse(session.moved_start ?? session.scheduled_start) + (def.live.offsetMin + def.live.lengthMin) * 60_000).toISOString()
    : session.locks_at;
  return { id: q.id, def, optionIds: Object.fromEntries(options.map((o) => [o.key, o.id])), locksAt, voided: q.status === 'void' && q.resolved_by === 'card-change' };
}

/** Both sources' data for the sessions a settle needs (the race also needs qualifying and the sprint for weekend questions). */
export async function weekendData(year: number, round: number, sessions: Row[], entries: EntryDriver[], kinds: Section[], f1Link: string | null = null): Promise<{ openf1: WeekendData; jolpica: WeekendData; formula1: WeekendData }> {
  const openf1: WeekendData = {};
  const jolpica: WeekendData = {};
  const formula1: WeekendData = {};
  for (const kind of kinds) {
    const s = sessions.find((x) => x.kind === kind);
    if (!s) continue;
    if (s.cancelled) { openf1[kind] = { classification: null, cancelled: true }; jolpica[kind] = { classification: null, cancelled: true }; formula1[kind] = { classification: null, cancelled: true }; continue; }
    // formula1.com: the official results pages, up within minutes of the flag
    if (f1Link) {
      try {
        const page = (p: string) => fetchText(pageUrl(year, f1Link, p)).catch(() => null);
        const results = await page(F1_PAGE[kind]);
        const table = readTable(results);
        if (table) {
          const drivers = driverMap(f1Drivers(table), entries.map((e) => ({ id: e.id, name: e.name, number: e.number })));
          const gridPage = F1_GRID[kind];
          formula1[kind] = formula1Session(kind, {
            results,
            grid: gridPage ? await page(gridPage) : null,
            fastest: kind === 'race' ? await page(F1_FASTEST) : null,
          }, drivers);
        }
      } catch { /* a source that's down simply says nothing this run */ }
    }
    // Jolpica
    try {
      if (kind === 'qualifying') jolpica[kind] = { classification: parseQualifying(await fetchJson(`${JOLPICA}/${year}/${round}/qualifying.json`)) };
      if (kind === 'race') {
        jolpica[kind] = { classification: parseRaceResults(await fetchJson(`${JOLPICA}/${year}/${round}/results.json`)) };
        // the live call's lap; if the lap isn't there this source says nothing about it
        const lead = jolpica[kind]!.classification ? parseLapLeader(await fetchJson(`${JOLPICA}/${year}/${round}/laps/${LIVE_LAP}.json`).catch(() => null)) : null;
        if (lead) jolpica[kind]!.lapLeaders = { [lead.lap]: lead.driverId };
      }
      if (kind === 'sprint') jolpica[kind] = { classification: parseRaceResults(await fetchJson(`${JOLPICA}/${year}/${round}/sprint.json`), 'SprintResults') };
      // Sprint Qualifying: not in the Ergast scheme — OpenF1 only, so its questions go to the admin queue with a suggestion
    } catch { /* a source that's down simply says nothing this run */ }
    // OpenF1
    try {
      let key = s.openf1_key as number | null;
      if (!key) {
        const found = (await list(`${OPENF1}/sessions?year=${year}`)).find((x) => sectionOf(String(x.session_name)) === kind && Math.abs(Date.parse(x.date_start) - Date.parse(s.scheduled_start)) < 6 * 3_600_000);
        key = found ? Number(found.session_key) : null;
      }
      if (!key) continue;
      const drivers = driverMap(await list(`${OPENF1}/drivers?session_key=${key}`), entries.map((e) => ({ id: e.id, name: e.name, number: e.number })));
      const results = await list(`${OPENF1}/session_result?session_key=${key}`);
      const race = kind === 'race' || kind === 'sprint';
      openf1[kind] = sessionData(kind, {
        drivers, results,
        grid: race ? await list(`${OPENF1}/starting_grid?session_key=${key}`).catch(() => undefined) : undefined,
        laps: race ? await list(`${OPENF1}/laps?session_key=${key}`).catch(() => undefined) : undefined,
        raceControl: race ? await list(`${OPENF1}/race_control?session_key=${key}`).catch(() => undefined) : undefined,
        stints: race ? await list(`${OPENF1}/stints?session_key=${key}`).catch(() => undefined) : undefined,
      });
      (s as Row).openf1_key = key;
    } catch { /* same */ }
  }
  return { openf1, jolpica, formula1 };
}

/** Collect, settle and publish one section. Returns what happened, for the log. */
export async function settleSession(db: Db, weekend: Row, session: Row, year: number, now: number, opts: { force?: boolean; recheck?: boolean } = {}): Promise<string> {
  const { data: sessions } = await db.from('sessions').select('*').eq('weekend_id', weekend.id);
  const { data: qrows } = await db.from('questions').select('*').eq('scored_session_id', session.id);
  if (!qrows?.length) return 'no questions';
  const qids = qrows.map((q) => q.id);
  const [{ data: orows }, { data: entryRows }] = await Promise.all([
    db.from('options').select('*').in('question_id', qids),
    db.from('weekend_entries').select('driver_id, team_id, drivers(name, number, code), teams(name)').eq('weekend_id', weekend.id),
  ]);
  const entries: EntryDriver[] = ((entryRows ?? []) as Row[]).map((e) => ({ id: e.driver_id, name: e.drivers?.name, number: e.drivers?.number ?? null, code: e.drivers?.code ?? null, teamId: e.team_id, team: e.teams?.name ?? '' }));
  const teamOf = (id: string) => entries.find((e) => e.id === id)?.teamId;
  const stored = qrows.map((q) => defFromRow(q, (orows ?? []).filter((o) => o.question_id === q.id), sessions ?? []));

  const kinds = [...new Set<Section>([session.kind, ...(qrows.some((q) => q.is_weekend) ? (['qualifying', 'sprint', 'race'] as Section[]) : [])])];
  const f1Link = await formula1Link(db, weekend, year).catch(() => null);
  const { openf1, jolpica, formula1 } = await weekendData(year, weekend.round, sessions ?? [], entries, kinds, f1Link);
  const bySource: Record<string, WeekendData> = { openf1, jolpica, formula1 };
  if (session.openf1_key === null && (sessions ?? []).find((s) => s.id === session.id)?.openf1_key) {
    await db.from('sessions').update({ openf1_key: (sessions ?? []).find((s) => s.id === session.id)!.openf1_key }).eq('id', session.id);
  }
  const at = new Date(now).toISOString();
  const fresh = Object.entries(bySource).flatMap(([name, data]) => reportsFromSource(name, stored, data, teamOf, at))
    // a source that has nothing for a session says nothing (rather than "can't tell")
    .filter((r) => {
      const def = stored.find((s) => s.id === r.questionId)!.def;
      const src = bySource[r.source]?.[def.section];
      if (r.answer !== null) return true;
      // nor does one whose data doesn't cover the question (no race control, no tyres, no grid yet…)
      return sourceCovers(def, src);
    });
  // Driver of the Day: F1's official "voted Driver of the Day" headline, when it's unambiguous
  const dotd = stored.filter((q) => q.def.kind === 'driver_of_the_day');
  if (dotd.length) {
    try {
      const race = (sessions ?? []).find((s) => s.kind === 'race');
      const named = driverOfTheDay(parseFeed(await fetchText(F1_NEWS)), entries.map((e) => ({ id: e.id, name: e.name })), race?.moved_start ?? race?.scheduled_start ?? session.scheduled_start, String(weekend.name ?? ''));
      if (named) for (const q of dotd) if (q.optionIds[named.driverId]) fresh.push({ questionId: q.id, source: 'f1news', answer: [q.optionIds[named.driverId]], evidence: named.headline, createdAt: at });
    } catch { /* the feed being down just means the admin confirms it */ }
  }
  const { data: existing } = await db.from('result_reports').select('*').in('question_id', qids);
  const toWrite = changedReports((existing ?? []).map((e) => ({ questionId: e.question_id, source: e.source, answer: e.answer, createdAt: e.created_at })), fresh);
  if (toWrite.length) await db.from('result_reports').insert(toWrite.map((r) => ({ question_id: r.questionId, source: r.source, answer: r.answer, evidence: r.evidence ?? null })));
  await db.from('sessions').update({ last_checked_at: at }).eq('id', session.id);
  if (opts.recheck && !toWrite.length) return 'no change';

  const reports: ResultReport[] = [...(existing ?? []).map((e) => ({ questionId: e.question_id, source: e.source, answer: e.answer, isAdmin: e.is_admin, createdAt: e.created_at })), ...toWrite];
  const { data: picks } = await db.from('picks').select('user_id, question_id, option_id, is_push, slot, picked_at').in('question_id', qids);
  const { data: members } = await db.from('memberships').select('group_id, user_id, joined_at, left_at');
  const groupIds = [...new Set((members ?? []).map((m) => m.group_id))];
  const out = settleSection({
    questions: stored,
    reports,
    // per session, the first source with a classification (OpenF1, then formula1.com, then Jolpica)
    data: Object.fromEntries((['sprint_qualifying', 'sprint', 'qualifying', 'race'] as Section[]).map((k) => [k, [openf1, formula1, jolpica].map((d) => d[k]).find((x) => x?.classification || x?.cancelled)]).filter(([, v]) => v)) as WeekendData,
    entryList: entries.map((e) => e.id),
    picks: (picks ?? []).map((p) => ({ userId: p.user_id, questionId: p.question_id, optionId: p.option_id, isPush: p.is_push, slot: p.slot, pickedAt: p.picked_at })),
    groups: groupIds.map((g) => ({ groupId: g, members: (members ?? []).filter((m) => m.group_id === g).map((m) => ({ userId: m.user_id, joinedAt: m.joined_at, leftAt: m.left_at })) })),
    endsAt: session.ends_at,
    now: new Date(now),
    force: opts.force,
  });

  // the admin queue: anything a source can't settle, and anything still waiting 6 hours on (e.g.
  // Sprint Qualifying, which only one source covers) — with what the sources said, for one tap
  const late = now > Date.parse(session.ends_at) + 6 * 3_600_000;
  // Driver of the Day: F1 usually announces it within the hour; after 2 hours, ask an admin
  const announceLate = now > Date.parse(session.ends_at) + 2 * 3_600_000;
  // safety car, red flag, tyres and the like have one source (OpenF1): it's re-read every hour,
  // so give it a full day before bothering an admin
  const oneSourceLate = now > Date.parse(session.ends_at) + 24 * 3_600_000;
  const lateFor = (id: string) => {
    const def = stored.find((q) => q.id === id)?.def;
    return def?.adminConfirmOnly ? announceLate : def?.minSources === 1 ? oneSourceLate : late;
  };
  for (const o of out.outcomes) {
    const manual = o.state === 'manual' || (o.state === 'waiting' && lateFor(o.id));
    const said = reports.filter((r) => r.questionId === o.id && !r.isAdmin && r.answer !== null).sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0]?.answer;
    await db.from('questions').update({
      needs_admin: manual,
      needs_reason: manual ? (o.state === 'waiting' ? `${o.reason ?? 'Waiting'} after ${((d) => (d?.adminConfirmOnly ? 2 : d?.minSources === 1 ? 24 : 6))(stored.find((q) => q.id === o.id)?.def)} hours` : o.reason ?? null) : null,
      suggestion: manual ? (o.suggestion ?? said ?? null) : null,
    }).eq('id', o.id);
  }
  await db.from('sessions').update({ settle_note: out.blocked }).eq('id', session.id);
  if (!out.complete) {
    // the race itself still not settled 4 hours after the flag: tell the admin what's holding it up
    if (session.kind === 'race' && now > Date.parse(session.ends_at) + RACE_ALERT_HOURS * 3_600_000) {
      const open = out.outcomes.filter((o) => o.state === 'waiting' || o.state === 'manual');
      const names = open.slice(0, 3).map((o) => stored.find((q) => q.id === o.id)?.def.prompt).filter(Boolean).join('; ');
      await notifyAdminsOnce(db, `race-unsettled:${session.id}`, `${weekend.name}: race not settled ${RACE_ALERT_HOURS} hours on`, `${open.length} result(s) still open${names ? `: ${names}${open.length > 3 ? ` and ${open.length - 3} more` : ''}` : ''}. ${out.blocked ?? ''} Tap Admin to settle it by hand.`.trim());
    }
    if (out.outcomes.some((o) => o.state === 'manual' || (o.state === 'waiting' && lateFor(o.id)))) {
      await notifyAdminsOnce(db, `queue:${session.id}`, 'Results need a look', `${weekend.name} · ${SECTION_LABEL[session.kind as Section]}: ${out.blocked}`);
    }
    return out.blocked ?? 'waiting';
  }
  // a re-check: everyone's points for this section before it, so we can say what changed
  const { data: prev } = opts.recheck ? await db.from('scores').select('user_id, points').eq('session_id', session.id).is('group_id', null) : { data: [] as Row[] };
  const { error } = await db.rpc('apply_settlement', {
    p_session: session.id,
    p_questions: out.outcomes.map((o) => ({ id: o.id, status: o.state, correct_option_ids: o.correctOptionIds, void_option_ids: o.voidOptionIds, resolved_by: 'autopilot' })),
    p_scores: out.scores.map((s) => ({ group_id: s.groupId ?? '', user_id: s.userId, points: s.points, correct: s.correct, bold_correct: s.boldCorrect, exact_podiums: s.exactPodiums, first_pick_at: s.firstPickAt, breakdown: s.picks })),
    p_actor: null,
  });
  if (error) throw new Error(`apply_settlement: ${error.message}`);
  const pickers = [...new Set((picks ?? []).map((p) => p.user_id))];
  if (opts.recheck) {
    // only people whose points moved hear about it; Spoiler Shield on: no numbers
    const before = new Map<string, number>((prev ?? []).map((r: Row) => [r.user_id as string, Number(r.points)] as [string, number]));
    const after = new Map(out.scores.filter((x) => x.groupId === null).map((x) => [x.userId, x.points]));
    const changed = pickers.filter((u) => (after.get(u) ?? 0) !== (before.get(u) ?? 0));
    if (changed.length && (await once(db, `corrected:${session.id}:${at.slice(0, 16)}`))) {
      const { data: open } = await db.from('profiles').select('id').in('id', changed).eq('spoiler_free', false);
      const shown = new Set((open ?? []).map((p) => p.id as string));
      await push(await tokensFor(db, changed.filter((u) => !shown.has(u))), MESSAGES.corrected(weekend.name), { weekend: weekend.id });
      const section = SECTION_LABEL[session.kind as Section];
      for (const u of changed.filter((x) => shown.has(x))) {
        const total = after.get(u) ?? 0;
        await push(await tokensFor(db, [u]), MESSAGES.correctedBy(weekend.name, section, total - (before.get(u) ?? 0), total), { weekend: weekend.id });
      }
    }
    return changed.length ? `rescored after an official change (${changed.length} score${changed.length === 1 ? '' : 's'} moved)` : 'rescored, nobody’s points moved';
  }
  if (await once(db, `results:${session.id}`)) {
    // Spoiler Shield on (the default): the spoiler-safe push. Off: how you did and where it left you.
    const section = SECTION_LABEL[session.kind as Section];
    const told = await personalResults(db, weekend, session.id, pickers);
    await push(await tokensFor(db, pickers.filter((u) => !told.has(u))), MESSAGES.results(section, weekend.name), { weekend: weekend.id });
    for (const [u, line] of told) await push(await tokensFor(db, [u]), { title: 'Results are in', body: `${section} · ${weekend.name}: ${line}` }, { weekend: weekend.id });
  }
  if (session.kind === 'qualifying' || session.kind === 'sprint_qualifying') {
    const next = (sessions ?? []).find((s) => s.kind === (session.kind === 'qualifying' ? 'race' : 'sprint'));
    if (next && Date.parse(next.locks_at) > now && (await once(db, `grid:${next.id}`))) await push(await tokensFor(db, null), MESSAGES.gridSet(SECTION_LABEL[next.kind as Section]), { weekend: weekend.id });
  }
  return `published (${out.scores.length} scores)`;
}

/** Every session that's due: first collection after it ends, then hourly re-checks for 7 days. */
export async function results(db: Db, weekend: Row, year: number, now: number, log: string[]) {
  const { data: sessions } = await db.from('sessions').select('*').eq('weekend_id', weekend.id).order('scheduled_start');
  for (const s of sessions ?? []) {
    if (s.cancelled) continue;
    if (s.status === 'open' && collectDue(s.ends_at, now)) {
      log.push(`R${weekend.round} ${s.kind}: ${await settleSession(db, weekend, s, year, now)}`);
    } else if (s.status === 'settled' && recheckDue(s.ends_at, now, s.last_checked_at)) {
      log.push(`R${weekend.round} ${s.kind} re-check: ${await settleSession(db, weekend, s, year, now, { recheck: true })}`);
    }
  }
}

// ── end of season ─────────────────────────────────────────────────────────────────────────────
/** Once the last race is final (7 days after), settle the season picks from the final standings. */
export async function settleSeason(db: Db, season: Row, year: number, lastRaceEnd: string, now: number, log: string[]) {
  if (now < Date.parse(lastRaceEnd) + 7 * 86_400_000) return;
  const { data: qs } = await db.from('season_questions').select('*, season_options(*)').eq('season_id', season.id).eq('status', 'open');
  if (!qs?.length) return;
  const wdc = parseChampion(await fetchJson(`${JOLPICA}/${year}/driverStandings.json`), 'driver');
  const wcc = parseChampion(await fetchJson(`${JOLPICA}/${year}/constructorStandings.json`), 'constructor');
  const winners = distinctWinners(await fetchJson(`${JOLPICA}/${year}/results/1.json?limit=100`));
  let firstTime = false;
  for (const w of winners) {
    const wins = (await fetchJson(`${JOLPICA}/drivers/${w}/results/1.json?limit=1`))?.MRData?.RaceTable?.Races?.[0];
    if (wins && Number(wins.season) === year) firstTime = true;
  }
  if (!wdc || !wcc || !winners.length) { log.push(`${year}: final standings not available yet`); return; }
  const band = winners.length <= 3 ? '1_3' : winners.length <= 5 ? '4_5' : winners.length <= 7 ? '6_7' : '8';
  const answer: Record<string, string> = { wdc, wcc, winners: band, first_win: firstTime ? 'yes' : 'no' };
  const outcomes = qs.map((q) => {
    const opt = q.season_options.find((o: Row) => o.key === answer[q.key]);
    return { id: q.id, status: opt ? 'settled' : 'void', correct_option_ids: opt ? [opt.id] : [], resolved_by: 'autopilot' };
  });
  const { data: picks } = await db.from('season_picks').select('*').eq('season_id', season.id);
  const { data: members } = await db.from('memberships').select('group_id, user_id, joined_at, left_at');
  const scoring = qs.map((q, i) => ({
    id: q.id, section: 'season', status: outcomes[i].status as 'settled' | 'void', correctOptionIds: outcomes[i].correct_option_ids,
    options: q.season_options.map((o: Row) => ({ id: o.id, points: o.points, pushPenalty: 0 })), pushable: false, locksAt: q.locks_at, opensAt: q.opens_at, earlyBonus: true,
  }));
  const allPicks = (picks ?? []).map((p) => ({ userId: p.user_id, questionId: p.question_id, optionId: p.option_id, isPush: false, pickedAt: p.picked_at }));
  const groupIds = [...new Set((members ?? []).map((m) => m.group_id))];
  const scores = [
    ...scoreCard({ questions: scoring, allPicks, members: null }).map((s) => ({ ...s, groupId: null })),
    ...groupIds.flatMap((g) => scoreCard({ questions: scoring, allPicks, members: (members ?? []).filter((m) => m.group_id === g).map((m) => ({ userId: m.user_id, joinedAt: m.joined_at, leftAt: m.left_at })) }).map((s) => ({ ...s, groupId: g }))),
  ];
  const { error } = await db.rpc('apply_season_settlement', {
    p_season: season.id, p_questions: outcomes,
    p_scores: scores.map((s) => ({ group_id: s.groupId ?? '', user_id: s.userId, points: s.points, correct: s.correct, bold_correct: s.boldCorrect, first_pick_at: s.firstPickAt, breakdown: s.picks })),
    p_actor: null,
  });
  if (error) throw new Error(`apply_season_settlement: ${error.message}`);
  log.push(`${year}: season picks settled`);
}

// ── OUTSIDE LINE: the daily two-source check ──────────────────────────────────────────────────
/**
 * Once a day, every question's answers are worked out again from the history database and
 * compared with the hand-checked list. Agree → in the daily lap. Disagree → out, with the reason,
 * and the admin is told. A check that can't reach the database changes nothing.
 */
/** The history database said "slow down" (or the run's request budget is spent): carry on next run. */
class OutOfBudget extends Error {}

/**
 * OUTSIDE LINE: check the bank against the history database. Jolpica's free tier allows a few
 * hundred requests an hour and a full check needs ~150 (one per season), so downloads are kept in
 * history_cache (finished seasons never change; anything else is re-fetched after 6 days) and each
 * run fetches at most 40 new pages. The first full check takes a few runs; after that it's instant.
 */
export async function verifyBank(db: Db, now: number, finalRaceEnd: string | null, log: string[]) {
  const { data: rows } = await db.from('ol_questions').select('*');
  const due = dueForCheck(rows ?? [], now);
  if (!due.length) return;
  const { data: ents } = await db.from('ol_entities').select('*');
  const entities: Entity[] = (ents ?? []).map((e) => ({ id: e.id, kind: e.kind, name: e.name, fame: e.fame, aliases: e.aliases, jolpica: e.jolpica ?? undefined }));
  const season = lastCompleteSeason(new Date(now), finalRaceEnd);
  let budget = 40;
  const page = async (url: string) => {
    if (budget-- <= 0) throw new OutOfBudget();
    await new Promise((r) => setTimeout(r, 400));
    try {
      return await fetchJson(url);
    } catch (e) {
      if (/HTTP 429/.test((e as Error).message)) { budget = 0; throw new OutOfBudget(); }
      throw e;
    }
  };
  const memo = new Map<string, Promise<Row>>();
  const get = (path: string) => {
    if (!memo.has(path)) memo.set(path, (async () => {
      const { data: hit } = await db.from('history_cache').select('body, fetched_at').eq('path', path).maybeSingle();
      const year = Number(path.match(/^\/(\d{4})\//)?.[1] ?? 0);
      const final = year > 0 && year <= season;
      // the season being raced: fresh after every race; everything else that can change: weekly
      const fresh = year > season ? 12 * 3_600_000 : 6 * 86_400_000;
      if (hit && (final || now - Date.parse(hit.fetched_at) < fresh)) return hit.body as Row;
      const body = await fetchAllPages(JOLPICA, path, page);
      await db.from('history_cache').upsert({ path, body, fetched_at: new Date(now).toISOString() });
      return body;
    })());
    return memo.get(path)!;
  };
  let agree = 0;
  let waiting = 0;
  const failed: string[] = [];
  const updated: string[] = [];
  const nameOf = (id: string) => entities.find((e) => e.id === id)?.name ?? id;
  /** names the bank doesn't know yet (a new driver, team or circuit) become entities */
  const learn = async (kind: Entity['kind'], names: string[]) => {
    const circuits: Row[] = kind === 'circuit' ? ((await get('/circuits.json')) as Row)?.MRData?.CircuitTable?.Circuits ?? [] : [];
    const fresh = names.map((n) => {
      const e = newEntity(kind, n, entities, kind === 'circuit' ? 3 : 2, circuits.find((c) => c.circuitId === n));
      entities.push(e);
      return e;
    });
    const { error } = await db.from('ol_entities').insert(fresh.map((e) => ({ id: e.id, kind: e.kind, name: e.name, fame: e.fame, aliases: e.aliases ?? [], jolpica: e.jolpica ?? null })));
    if (error) throw new Error(`could not add ${names.join(', ')}: ${error.message}`);
  };
  for (const q of due) {
    if (budget <= 0) { waiting++; continue; }
    try {
      const bq = { key: q.key, difficulty: q.difficulty, category: q.category, kind: q.kind, prompt: q.prompt, answers: q.answers, pending: q.pending, check: q.check } as BankQuestion;
      const live = isLive(q.check);
      let v = await verifyQuestion(bq, entities, get, season);
      const at = new Date(now).toISOString();
      // Keep the bank up to date by itself. A "this season so far" question simply takes the
      // database's answers after every race. Any other question only ever GAINS answers (a new
      // winner, a driver's first podium) — if the database disagrees with an answer we already
      // have, that needs a person, so it's taken out as before.
      if (v.unknown.length && (live || !v.extra.length)) {
        await learn(v.kind, v.unknown);
        v = await verifyQuestion(bq, entities, get, season);
      }
      if (live && !v.unknown.length) {
        const answers = v.computed;
        const changed = answers.length !== q.answers.length || answers.some((a) => !q.answers.includes(a));
        const enough = answers.length >= 3; // too few early in a season to make a good question
        const added = answers.filter((a) => !q.answers.includes(a));
        const note = enough ? (added.length ? `Updated after the latest race: added ${added.map(nameOf).join(', ')}` : null) : `Waiting for more races this season (${answers.length} answer${answers.length === 1 ? '' : 's'} so far)`;
        await db.from('ol_questions').update({ answers, active: enough, verified_at: at, verify_note: note }).eq('id', q.id);
        if (changed && added.length) updated.push(`${q.key} +${added.map(nameOf).join(', ')}`);
        if (enough) agree++;
        continue;
      }
      if (!v.ok && v.missing.length && !v.extra.length && !v.unknown.length) {
        const answers = [...q.answers, ...v.missing];
        await db.from('ol_questions').update({ answers, active: true, verified_at: at, verify_note: `Updated automatically: added ${v.missing.map(nameOf).join(', ')}` }).eq('id', q.id);
        updated.push(`${q.key} +${v.missing.map(nameOf).join(', ')}`);
        agree++;
        continue;
      }
      const note = v.ok ? (v.nowConfirmed.length ? `Now confirmed by the database: ${v.nowConfirmed.join(', ')} (pending can be cleared)` : null)
        : [v.missing.length && `missing ${v.missing.join(', ')}`, v.extra.length && `not confirmed: ${v.extra.join(', ')}`, v.unknown.length && `unknown to the bank: ${v.unknown.join(', ')}`].filter(Boolean).join(' · ') || 'no data';
      await db.from('ol_questions').update({ active: v.ok, verified_at: at, verify_note: note }).eq('id', q.id);
      if (v.ok) agree++;
      else failed.push(`${q.key}: ${note}`);
    } catch (e) {
      waiting++;
      if (!(e instanceof OutOfBudget)) log.push(`Outside Line ${q.key}: history database unreachable (${(e as Error).message.replace(/ for https?:\/\/\S+/, '')}), will retry`);
    }
  }
  log.push(`Outside Line check: ${agree} agree${updated.length ? ` (${updated.length} updated: ${updated.slice(0, 5).join('; ')})` : ''}${failed.length ? `, ${failed.length} taken out` : ''}${waiting ? `, ${waiting} still downloading history (continues next run)` : ''}`);
  if (failed.length) await notifyAdminsOnce(db, `bank:${new Date(now).toISOString().slice(0, 10)}`, 'OUTSIDE LINE: questions taken out', failed.slice(0, 3).join('\n'));
}

/**
 * Is this the server's own key (the scheduler)? The legacy service_role key (eyJ…) or a newer
 * sb_secret_ key — anything but the function's own key is confirmed with Supabase Auth, which only
 * lets a genuine server key list users.
 */
export async function isServerKey(token: string, url: string, serviceKey: string): Promise<boolean> {
  if (!token) return false;
  if (token === serviceKey) return true;
  // a legacy service_role key (eyJ…) won't equal the function's own key once the project uses the
  // newer keys, so any server-looking key is checked with Supabase Auth (a player's token fails it)
  if (!token.startsWith('sb_secret_') && !token.startsWith('eyJ')) return false;
  const res = await fetch(`${url}/auth/v1/admin/users?per_page=1`, { headers: { apikey: token, Authorization: `Bearer ${token}` } }).catch(() => null);
  return !!res && res.ok;
}

/**
 * For pickers with Spoiler Shield off: "you scored 18 pts. You're up to 2nd in Paddock Club."
 * Season totals per group before and after this section. Anyone it can't work out for gets the
 * spoiler-safe push instead.
 */
async function personalResults(db: Db, weekend: Row, sessionId: string, pickers: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    if (!pickers.length) return out;
    const { data: open } = await db.from('profiles').select('id').in('id', pickers).eq('spoiler_free', false);
    const users = (open ?? []).map((p) => p.id as string);
    if (!users.length) return out;
    const { data: weekends } = await db.from('weekends').select('id').eq('season_id', weekend.season_id);
    const { data: mine } = await db.from('memberships').select('group_id, user_id').in('user_id', users).is('left_at', null);
    const groupIds = [...new Set((mine ?? []).map((m) => m.group_id as string))];
    const wids = (weekends ?? []).map((w) => w.id as string);
    const [{ data: groups }, { data: rows }, { data: global }] = await Promise.all([
      groupIds.length ? db.from('groups').select('id, name').in('id', groupIds) : Promise.resolve({ data: [] as Row[] }),
      groupIds.length ? db.from('scores').select('group_id, user_id, session_id, points').in('group_id', groupIds).in('weekend_id', wids).range(0, 49999) : Promise.resolve({ data: [] as Row[] }),
      db.from('scores').select('user_id, points').is('group_id', null).eq('session_id', sessionId).in('user_id', users),
    ]);
    const totals: GroupTotals[] = (groups ?? []).map((g) => {
      const before = new Map<string, number>();
      const round = new Map<string, number>();
      for (const r of (rows ?? []).filter((x) => x.group_id === g.id)) {
        const m = r.session_id === sessionId ? round : before;
        m.set(r.user_id, (m.get(r.user_id) ?? 0) + Number(r.points));
      }
      return { id: g.id, name: g.name, before, after: withRound(before, round) };
    });
    for (const u of users) {
      const pts = (global ?? []).find((r) => r.user_id === u)?.points;
      if (pts === undefined) continue;
      const line = moveLine(bestMove(u, totals.filter((g) => (mine ?? []).some((m) => m.user_id === u && m.group_id === g.id))));
      out.set(u, `you scored ${pts} pts.${line ? ` ${line}` : ''}`);
    }
  } catch (e) {
    console.error('personal results', (e as Error).message);
  }
  return out;
}
