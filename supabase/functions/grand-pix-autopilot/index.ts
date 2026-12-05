// Autopilot — runs every 15 minutes (see supabase/cron.sql). Every step is safe to repeat.
//
//  1. Calendar:  this season's (and, from November, next season's) rounds and session times
//  2. Entries:   the entry list for the next weekend; season picks open before the first race
//  3. Cards:     on the Monday of race week, build the Weekend Card and publish it ("Card is out")
//  4. Remind:    an hour before each Parc Fermé, nudge anyone who hasn't confirmed (once)
//  5. Results:   20 minutes after a session, read OpenF1 + Jolpica, settle when the rules allow
//                (two sources agree, out 30 minutes after as provisional, final at 3 hours; admin for Driver of the Day) and publish;
//                re-check hourly for 7 days and rescore on any official change
//  6. Season:    a week after the last race, settle the season picks from the final standings
//  7. Trivia:    once a day, re-check every OUTSIDE LINE question against the history database;
//                only questions where both sources agree go into the daily lap
//
// POST {}                                 (service-role key: the scheduler)
// POST { dry_run: true }                  (admin: what's due, without writing)
// POST { settle_session: "<id>", force }  (admin: "Settle now" for one section)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildCardIfDue, ensureSeasonPicks, fetchEntryList, liveCallSoon, remind, results, settleSeason, settleSession, syncCalendar, verifyBank, isServerKey, type Db } from '../_shared/io.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  // GRAND PIX lives in its own schema (it can share a project with another app)
  const db = createClient(url, serviceKey, { auth: { persistSession: false }, db: { schema: Deno.env.get('GRANDPIX_SCHEMA') ?? 'grandpix' } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const body = await req.json().catch(() => ({}));
  if (!(await isServerKey(token, url, serviceKey))) {
    const { data: u } = await db.auth.getUser(token);
    const { data: p } = u.user ? await db.from('profiles').select('is_admin').eq('id', u.user.id).single() : { data: null };
    if (!p?.is_admin) return json({ error: { code: 'forbidden', message: 'Admins only' } }, 403);
  }
  const log: string[] = [];
  const now = Date.now();
  try {
    if (body.settle_session) {
      const { data: s } = await db.from('sessions').select('*').eq('id', body.settle_session).single();
      const { data: w } = await db.from('weekends').select('*, seasons(year)').eq('id', s!.weekend_id).single();
      log.push(await settleSession(db, w, s, w.seasons.year, now, { force: !!body.force }));
      return json({ ok: true, log });
    }
    if (body.dry_run) {
      log.push('dry run: nothing written');
      return json({ ok: true, log });
    }
    await run(db, now, log);
    await db.from('autopilot_runs').insert({ ok: true, log });
    return json({ ok: true, log });
  } catch (e) {
    log.push(`FAILED: ${String((e as Error).message ?? e)}`);
    await db.from('autopilot_runs').insert({ ok: false, log });
    return json({ ok: false, log }, 500);
  }
});

async function run(db: Db, now: number, log: string[]) {
  const year = new Date(now).getUTCFullYear();
  const years = new Date(now).getUTCMonth() >= 10 ? [year, year + 1] : [year];
  let thisSeasonEnd: string | null = null;
  for (const y of years) {
    const plan = await syncCalendar(db, y, now, log).catch((e) => { log.push(`calendar ${y}: ${e.message}`); return []; });
    if (!plan.length) continue;
    const { data: season } = await db.from('seasons').select('*').eq('year', y).single();
    const { data: weekends } = await db.from('weekends').select('*').eq('season_id', season!.id).order('round');
    const firstRace = plan[0].sessions.find((s) => s.kind === 'race')!.start;
    // the entry list only matters close to a weekend (or before the season, for season picks)
    // the next weekend that hasn't happened yet (starting mid-season, the rounds already run stay
    // in the calendar as drafts: they never get a card)
    const { data: starts } = await db.from('sessions').select('weekend_id, ends_at');
    const upcoming = (w: { id: string }) => (starts ?? []).some((s) => s.weekend_id === w.id && Date.parse(s.ends_at) > now);
    const next = (weekends ?? []).find((w) => w.status === 'draft' && !w.cancelled && upcoming(w));
    const needEntries = !!next || now < Date.parse(firstRace);
    const entries = needEntries ? await fetchEntryList(y, next?.round ?? 1).catch(() => []) : [];
    if (now < Date.parse(firstRace)) await ensureSeasonPicks(db, season!.id, y, entries, firstRace, now, log);
    if (next && entries.length) await buildCardIfDue(db, next, entries, y, now, log);
    for (const w of weekends ?? []) {
      if (w.status !== 'published' || w.cancelled) continue;
      const { data: sessions } = await db.from('sessions').select('*').eq('weekend_id', w.id);
      for (const s of sessions ?? []) await remind(db, w, s, now);
      for (const s of sessions ?? []) await liveCallSoon(db, w, s, now);
      await results(db, w, y, now, log);
    }
    // also re-check settled weekends inside the 7-day window
    for (const w of (weekends ?? []).filter((x) => x.status === 'settled')) await results(db, w, y, now, log);
    const lastRace = plan.at(-1)!.sessions.find((s) => s.kind === 'race')!.end;
    await settleSeason(db, season!, y, lastRace, now, log);
    if (y === year) thisSeasonEnd = lastRace;
  }
  // last: it uses whatever's left of the history database's hourly allowance
  await verifyBank(db, now, thisSeasonEnd, log).catch((e) => log.push(`Outside Line check: ${e.message}`));
}
