/**
 * DEMO MODE: answers the app's database reads and RPCs from the in-memory store, following the
 * same rules as the real database (Parc Fermé, one Push Lap per section, picks hidden until the
 * lock, season picks final). Only what the app actually asks for is implemented.
 */
import { ME, db, newId } from './store';
import { olEntities, olRpc } from './outsideline';
import { blitzDemoRpc, type DemoBlitzBank } from '@/blitz/demo';
import { ENTITIES, QUESTIONS } from '@/outsideline/bank';
import { aliasesFor, norm } from '@/outsideline/logic';
import { weekOf } from '../lib/battles';

type Row = Record<string, unknown>;
interface Builder { url: URL; method: string; headers: Headers; body?: unknown; isMaybeSingle?: boolean }

const now = () => Date.now();
const fail = (code: string) => { throw Object.assign(new Error(code), { code }); };
const locked = (sessionId: unknown) => Date.parse(db.sessions.find((s) => s.id === sessionId)!.locks_at as string) <= now();

function filterRows(table: string, params: URLSearchParams): Row[] {
  let rows = [...(db[table] ?? [])];
  for (const [col, raw] of params) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(col)) continue;
    const [op, ...rest] = raw.split('.');
    const val = rest.join('.');
    if (op === 'eq') rows = rows.filter((r) => String(r[col]) === val);
    else if (op === 'gt') rows = rows.filter((r) => String(r[col]) > val);
    else if (op === 'in') { const set = new Set(val.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))); rows = rows.filter((r) => set.has(String(r[col]))); }
    else if (op === 'is' && val === 'null') rows = rows.filter((r) => r[col] === null || r[col] === undefined);
    else if (op === 'neq') rows = rows.filter((r) => String(r[col]) !== val);
    else if (col === 'or') {
      // only the friend search uses it: name.ilike.%x%,display_name.ilike.%x%
      const term = (raw.match(/ilike\.%([^%]*)%/)?.[1] ?? '').toLowerCase();
      rows = rows.filter((r) => String(r.username ?? '').toLowerCase().includes(term) || String(r.display_name ?? '').toLowerCase().includes(term));
    }
  }
  if (table === 'friendships' || table === 'battles') rows = rows.filter((r) => r.user_a === ME || r.user_b === ME);
  // what RLS would hide: drafts, other people's picks before the lock
  if (table === 'picks') rows = rows.filter((r) => r.user_id === ME || locked(r.session_id));
  if (table === 'survivor_picks') rows = rows.filter((r) => r.user_id === ME || locked(db.sessions.find((x) => x.weekend_id === r.weekend_id && x.kind === 'race')?.id));
  if (table === 'season_picks') rows = rows.filter((r) => r.user_id === ME || Date.parse(db.season_questions.find((q) => q.id === r.question_id)!.locks_at as string) <= now());
  const order = params.get('order');
  if (order) {
    const [col, dir] = order.split('.');
    rows.sort((a, b) => (a[col] as number) > (b[col] as number) ? 1 : (a[col] as number) < (b[col] as number) ? -1 : 0);
    if (dir === 'desc') rows.reverse();
  }
  return rows;
}

/** The joins the app uses, e.g. weekends → sessions, questions → options. */
function embed(table: string, select: string, rows: Row[]): Row[] {
  return rows.map((r) => {
    const out: Row = { ...r };
    if (table === 'weekends' && select.includes('sessions(')) out.sessions = db.sessions.filter((s) => s.weekend_id === r.id);
    if (table === 'questions' && select.includes('options(')) out.options = db.options.filter((o) => o.question_id === r.id);
    if (table === 'season_questions' && select.includes('season_options(')) out.options = db.season_options.filter((o) => o.question_id === r.id);
    if (table === 'weekend_entries' && select.includes('teams(')) out.teams = db.teams.find((t) => t.id === r.team_id) ?? null;
    if (table === 'memberships' && select.includes('groups(')) out.groups = db.groups.find((g) => g.id === r.group_id) ?? null;
    if (table === 'memberships' && select.includes('profiles(')) out.profiles = db.profiles.find((p) => p.id === r.user_id) ?? null;
    if (table === 'weekends' && select.includes('seasons(')) out.seasons = db.seasons.find((x) => x.id === r.season_id) ?? null;
    if ((table === 'questions' || table === 'sessions') && select.includes('weekends(')) out.weekends = db.weekends.find((w) => w.id === r.weekend_id) ?? null;
    if (table === 'questions' && select.includes('sessions!')) out.sessions = db.sessions.find((s) => s.id === r.scored_session_id) ?? null;
    return out;
  });
}

export async function demoQuery(b: Builder): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120)); // feel like a network
  const table = b.url.pathname.split('/').pop()!;
  const params = b.url.searchParams;
  const single = (b.headers.get('Accept') ?? '').includes('pgrst.object');
  if (table === 'ol_entities') return olEntities();
  if (b.method === 'GET' || b.method === 'HEAD') {
    const rows = embed(table, params.get('select') ?? '*', filterRows(table, params));
    if (b.isMaybeSingle) return rows[0] ?? null;
    if (single) return rows[0] ?? fail('not found');
    return rows;
  }
  const body = (typeof b.body === 'string' ? JSON.parse(b.body) : b.body) as Row | Row[];
  if (b.method === 'POST') {
    // upsert (reveals)
    for (const row of Array.isArray(body) ? body : [body]) {
      const keyCols = table === 'reveals' ? ['user_id', 'session_id'] : ['id'];
      const hit = db[table].find((r) => keyCols.every((k) => r[k] === row[k]));
      if (hit) Object.assign(hit, row);
      else db[table].push({ ...row });
    }
    return null;
  }
  if (b.method === 'PATCH') {
    for (const r of filterRows(table, params)) Object.assign(db[table].find((x) => x === r || x.id === r.id)!, body);
    return null;
  }
  return null;
}

export async function demoRpc(fn: string, a: Record<string, unknown>): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 150));
  if (fn.startsWith('ol_')) return olRpc(fn, a);
  if (fn.startsWith('blitz_')) return blitzDemoRpc(blitzBank(), fn, a);
  switch (fn) {
    case 'friend_request':
    case 'friend_respond':
    case 'friend_remove': {
      const other = a.p_user as string;
      const [ua, ub] = [ME, other].sort();
      const f = db.friendships.find((x) => x.user_a === ua && x.user_b === ub);
      if (fn === 'friend_remove' || (fn === 'friend_respond' && !a.p_accept)) { db.friendships = db.friendships.filter((x) => x !== f); return null; }
      if (f) { if (fn === 'friend_respond' || f.requested_by !== ME) f.status = 'accepted'; return f.status === 'accepted' ? 'friends' : 'requested'; }
      if (fn === 'friend_request') db.friendships.push({ user_a: ua, user_b: ub, requested_by: ME, status: 'pending' });
      return 'requested';
    }
    case 'start_battle': {
      const friend = a.p_friend as string;
      const [ua, ub] = [ME, friend].sort();
      if (!db.friendships.some((x) => x.user_a === ua && x.user_b === ub && x.status === 'accepted')) fail('not_friends');
      const week = weekOf(new Date().toISOString());
      if (db.battles.some((b) => b.week === week && (b.user_a === ME || b.user_b === ME))) fail('already_battling');
      db.battles.push({ week, user_a: ua, user_b: ub, started_by: ME, created_at: new Date().toISOString() });
      return week;
    }
    case 'survivor_pick': {
      const w = db.weekends.find((x) => x.id === a.p_weekend);
      const race = db.sessions.find((x) => x.weekend_id === a.p_weekend && x.kind === 'race');
      if (!w || !race) fail('weekend_not_open');
      if (locked(race!.id)) fail('picks_locked');
      db.survivor_picks = db.survivor_picks.filter((p) => !(p.user_id === ME && p.weekend_id === w!.id));
      db.survivor_picks.push({ user_id: ME, season_id: w!.season_id, weekend_id: w!.id, driver_id: a.p_driver, picked_at: new Date().toISOString() });
      return null;
    }
    case 'submit_pick': {
      const q = db.questions.find((x) => x.id === a.p_question)!;
      if (locked(q.session_id)) fail('parc_ferme');
      if (a.p_push && !q.pushable) fail('not_pushable');
      if (a.p_push) db.picks.filter((p) => p.user_id === ME && p.session_id === q.session_id).forEach((p) => { p.is_push = false; });
      db.picks = db.picks.filter((p) => !(p.user_id === ME && p.question_id === q.id && (p.slot === a.p_slot || p.option_id === a.p_option)));
      db.picks.push({ user_id: ME, question_id: q.id, slot: a.p_slot, option_id: a.p_option, weekend_id: q.weekend_id, session_id: q.session_id, is_push: !!a.p_push, picked_at: new Date().toISOString() });
      return null;
    }
    case 'clear_pick': {
      const q = db.questions.find((x) => x.id === a.p_question)!;
      if (locked(q.session_id)) fail('parc_ferme');
      db.picks = db.picks.filter((p) => !(p.user_id === ME && p.question_id === q.id && (a.p_slot == null || p.slot === a.p_slot)));
      db.pick_confirmations = db.pick_confirmations.filter((c) => !(c.user_id === ME && c.session_id === q.session_id));
      return null;
    }
    case 'confirm_picks': {
      const qs = db.questions.filter((q) => q.session_id === a.p_session && q.status === 'open');
      const needed = qs.reduce((n, q) => n + (q.picks_allowed as number), 0);
      const mine = db.picks.filter((p) => p.user_id === ME && p.session_id === a.p_session).length;
      if (!needed || mine < needed) fail('picks_incomplete');
      db.pick_confirmations.push({ user_id: ME, session_id: a.p_session, confirmed_at: new Date().toISOString() });
      return null;
    }
    case 'sports_brain_week': return a.p_week === 1
      ? [{ rank: 1, user_id: 'demo-ada', display_name: 'Ada', score: 212, apps: 3, wrestling: 70, f1: 67, football: 75, calls: 31, week_start: '2026-11-23' }]
      : [
        { rank: 1, user_id: 'demo-ada', display_name: 'Ada', score: 198, apps: 3, wrestling: 64, f1: 71, football: 63, calls: 28, week_start: '2026-11-30' },
        { rank: 2, user_id: ME, display_name: 'You', score: 142, apps: 2, wrestling: null, f1: 72, football: 70, calls: 19, week_start: '2026-11-30' },
        { rank: 3, user_id: 'demo-bo', display_name: 'Bo', score: 80, apps: 1, wrestling: null, f1: 80, football: null, calls: 5, week_start: '2026-11-30' },
      ];
    case 'sports_brain': return [
      { rank: 1, user_id: 'demo-ada', display_name: 'Ada', brain: 251, apps: 3, wrestling: 88, f1: 79, football: 84 },
      { rank: 2, user_id: ME, display_name: 'You', brain: 155, apps: 2, wrestling: null, f1: 81, football: 74 },
      { rank: 3, user_id: 'demo-bo', display_name: 'Bo', brain: 97, apps: 1, wrestling: null, f1: 97, football: null },
    ];
    case 'pick_split': {
      const members = a.p_group ? new Set(db.memberships.filter((m) => m.group_id === a.p_group).map((m) => m.user_id)) : null;
      const counts = new Map<string, { question_id: unknown; option_id: unknown; picks: number }>();
      for (const p of db.picks.filter((x) => x.session_id === a.p_session && (!members || members.has(x.user_id)))) {
        const k = `${p.question_id}|${p.option_id}`;
        const c = counts.get(k) ?? { question_id: p.question_id, option_id: p.option_id, picks: 0 };
        c.picks += 1;
        counts.set(k, c);
      }
      return [...counts.values()];
    }
    case 'group_pick_progress':
      return db.memberships.filter((m) => m.group_id === a.p_group).map((m) => ({
        user_id: m.user_id,
        picks: db.picks.filter((p) => p.user_id === m.user_id && p.session_id === a.p_session).length,
        has_push: db.picks.some((p) => p.user_id === m.user_id && p.session_id === a.p_session && p.is_push),
        confirmed: db.pick_confirmations.some((c) => c.user_id === m.user_id && c.session_id === a.p_session),
      }));
    case 'leaderboard': {
      const rows = db.scores.filter((s) => (s.group_id ?? null) === (a.p_group ?? null) && (!a.p_weekend || s.weekend_id === a.p_weekend));
      const by = new Map<string, Row>();
      for (const s of rows) {
        const p = db.profiles.find((x) => x.id === s.user_id)!;
        const r = by.get(s.user_id as string) ?? { user_id: s.user_id, display_name: p.display_name, username: p.username, points: 0, correct: 0, bold_correct: 0, exact_podiums: 0, weekends: new Set() };
        r.points = (r.points as number) + (s.points as number);
        r.correct = (r.correct as number) + (s.correct as number);
        r.bold_correct = (r.bold_correct as number) + (s.bold_correct as number);
        r.exact_podiums = (r.exact_podiums as number) + (s.exact_podiums as number);
        (r.weekends as Set<unknown>).add(s.weekend_id);
        by.set(s.user_id as string, r);
      }
      return [...by.values()].map((r): Row => ({ ...r, weekends: (r.weekends as Set<unknown>).size })).sort((x, y) => (y.points as number) - (x.points as number));
    }
    case 'submit_season_pick': {
      if (db.season_picks.some((p) => p.user_id === ME && p.question_id === a.p_question)) fail('season_pick_final');
      const q = db.season_questions.find((x) => x.id === a.p_question)!;
      db.season_picks.push({ user_id: ME, question_id: a.p_question, option_id: a.p_option, season_id: q.season_id, picked_at: new Date().toISOString() });
      return null;
    }
    case 'season_pick_split':
      return [];
    case 'create_group': {
      const g = { id: newId(), name: a.p_name, invite_code: 'NEW123', created_by: ME, created_at: new Date().toISOString() };
      db.groups.push(g);
      db.memberships.push({ group_id: g.id, user_id: ME, role: 'owner', joined_at: g.created_at, left_at: null });
      return g;
    }
    case 'admin_answer': {
      const q = db.questions.find((x) => x.id === a.p_question)!;
      q.needs_admin = false;
      return null;
    }
    case 'admin_lock_now': {
      const s = db.sessions.find((x) => x.id === a.p_session)!;
      Object.assign(s, { locked_early_at: new Date().toISOString(), locks_at: new Date().toISOString() });
      return null;
    }
    default:
      return fail(`Not available in the demo (${fn})`);
  }
}

// BLITZ in the demo: the real Outside Line bank, against the demo friends
let bank: DemoBlitzBank | null = null;
function blitzBank(): DemoBlitzBank {
  if (bank) return bank;
  const byId = new Map(ENTITIES.map((e) => [e.id, e]));
  const typed = new Map<string, string>();
  for (const e of ENTITIES) for (const al of aliasesFor(e, ENTITIES)) if (!typed.has(`${e.kind}:${al}`)) typed.set(`${e.kind}:${al}`, e.id);
  const kindOf = new Map(QUESTIONS.map((q) => [q.key, q.kind]));
  const friends = db.profiles.filter((p) => p.id !== ME).slice(0, 4).map((p) => ({ id: p.id as string, name: p.display_name as string }));
  bank = {
    questions: QUESTIONS.filter((q) => q.answers.length >= 12).map((q) => ({ id: q.key, prompt: q.prompt, answers: q.answers })),
    match: (q, t) => {
      const kind = kindOf.get((bank!.questions.find((x) => x.answers === q.answers)?.id) ?? '') ?? 'driver';
      const id = typed.get(`${kind}:${norm(t)}`);
      return id ? { id, name: byId.get(id)!.name } : null;
    },
    nameOf: (id) => byId.get(id)?.name ?? id,
    me: ME,
    friends,
  };
  return bank;
}
