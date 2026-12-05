/** Shared helpers for database tests: run as a player, make users, write a real Weekend Card. */
import { Client } from 'pg';
import { randomUUID } from 'crypto';
import { buildWeekendCard, scoringSection } from '../../supabase/functions/_shared/game/templates';
import type { Section } from '../../supabase/functions/_shared/game/types';
import { drivers, teams, weekend } from '../../supabase/functions/_shared/game/__tests__/fixtures';

export const db = new Client({ connectionString: process.env.DATABASE_URL, options: '-c search_path=grandpix,extensions,public' });
export const sql = (text: string, params: unknown[] = []) => db.query(text, params);

/** Run fn as a signed-in player (or signed out when uid is null), inside a transaction. */
export async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query('begin');
  try {
    await db.query(`set local role ${uid ? 'authenticated' : 'anon'}`);
    if (uid) await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    const out = await fn();
    await db.query('commit');
    return out;
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
}

export async function user(name: string, meta: Record<string, string> = {}) {
  const id = randomUUID();
  await sql('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [id, `${name}@example.test`, meta]);
  return id;
}

let seeded = false;
async function seedGrid() {
  if (seeded) return;
  for (const t of teams) await sql('insert into teams (id, name) values ($1, $2) on conflict do nothing', [t.id, t.name]);
  for (const d of drivers) await sql('insert into drivers (id, name) values ($1, $2) on conflict do nothing', [d.id, d.name]);
  seeded = true;
}

export interface Card {
  weekendId: string;
  seasonId: string;
  session: Record<Section, string>;
  /** question key → id */
  q: Record<string, string>;
  /** "questionKey:optionKey" → option id */
  o: Record<string, string>;
}

/**
 * A published Weekend Card. `locks` = minutes from now until each section locks
 * (negative = already in Parc Fermé).
 */
export async function card(locks: Partial<Record<Section, number>> = {}, sprint = false): Promise<Card> {
  await seedGrid();
  // every test file shares the database: take the next free round (a new test season every 40)
  const { rows: [{ n }] } = await sql(`select count(*)::int as n from weekends`);
  const year = 2027 + Math.floor(n / 40);
  const round = (n % 40) + 1;
  await sql(`insert into seasons (year, name, starts_at, ends_at) values ($1::int, $1::text, make_date($1::int, 1, 1), make_date($1::int + 1, 1, 1)) on conflict do nothing`, [year]);
  const { rows: [season] } = await sql(`select id from seasons where year = $1`, [year]);
  const { rows: [w] } = await sql(
    `insert into weekends (season_id, round, name, sprint, status) values ($1, $2, 'Test Grand Prix', $3, 'published') returning id`,
    [season.id, round, sprint],
  );
  for (const d of drivers) await sql('insert into weekend_entries (weekend_id, driver_id, team_id) values ($1, $2, $3)', [w.id, d.id, d.teamId]);
  const sections: Section[] = sprint ? ['sprint_qualifying', 'sprint', 'qualifying', 'race'] : ['qualifying', 'race'];
  const defaults: Record<Section, number> = { sprint_qualifying: 60, sprint: 120, qualifying: 180, race: 240 };
  const session = {} as Record<Section, string>;
  for (const s of sections) {
    const start = new Date(Date.now() + (locks[s] ?? defaults[s]) * 60_000);
    const { rows: [row] } = await sql(
      `insert into sessions (weekend_id, kind, scheduled_start, ends_at) values ($1, $2, $3, $3::timestamptz + interval '2 hours') returning id`,
      [w.id, s, start],
    );
    session[s] = row.id;
  }
  const q: Record<string, string> = {};
  const o: Record<string, string> = {};
  let sort = 0;
  for (const def of buildWeekendCard(weekend(sprint))) {
    const { rows: [qr] } = await sql(
      `insert into questions (weekend_id, session_id, scored_session_id, key, kind, prompt, sort, pushable, admin_confirm_only, min_sources,
         multi_correct, picks_allowed, ordered, order_bonus, about, is_weekend, live_offset_min, live_length_min)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) returning id`,
      [w.id, session[def.section], session[scoringSection(def)], def.key, def.kind, def.prompt, sort++, def.pushable, def.adminConfirmOnly,
        def.minSources, !!def.multiCorrect, def.picks ?? 1, !!def.ordered, def.orderBonus ?? 0, def.about ?? [], !!def.weekend,
        def.live?.offsetMin ?? null, def.live?.lengthMin ?? null],
    );
    q[def.key] = qr.id;
    let osort = 0;
    for (const opt of def.options) {
      const { rows: [or] } = await sql(
        `insert into options (question_id, key, label, points, push_penalty, sort) values ($1, $2, $3, $4, $5, $6) returning id`,
        [qr.id, opt.key, opt.label, opt.points, opt.pushPenalty, osort++],
      );
      o[`${def.key}:${opt.key}`] = or.id;
    }
  }
  return { weekendId: w.id, seasonId: season.id, session, q, o };
}

/** Move a section's lock into the past (as if the session had started). */
export async function lockNow(sessionId: string) {
  await sql(`update sessions set scheduled_start = clock_timestamp(), ends_at = clock_timestamp() + interval '2 hours' where id = $1`, [sessionId]);
}

export const errorOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};
