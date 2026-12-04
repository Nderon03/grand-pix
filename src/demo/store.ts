/**
 * DEMO MODE (EXPO_PUBLIC_DEMO=1): the whole app runs against an in-memory copy of the database, so
 * it can be tried before a Supabase project exists. Nothing leaves the device.
 *
 * Real F1, made-up players: the 2026 grid (11 teams, 22 drivers), the 2026 finale in Abu Dhabi
 * (4–6 December) as this weekend's card, and the 2027 season opener in Bahrain (12–14 March 2027).
 * No real race results are invented: the demo has none until you press "Simulate the weekend" in
 * Race control, and anything simulated is labelled SIMULATED everywhere it shows.
 */
import { buildSeasonQuestions, buildWeekendCard, scoringSection, type WeekendDef } from '@game/templates.ts';
import { reportsFromSource, settleSection, type StoredQuestion } from '@game/settle.ts';
import type { ClassifiedRow, WeekendData } from '@game/rules.ts';
import type { Driver, Section, Team } from '@game/types.ts';
import { QUESTIONS } from '@/outsideline/bank';
import { weekOf } from '../lib/battles';

type Row = Record<string, unknown>;
export const ME = '00000000-0000-4000-8000-000000000001';
const H = 3_600_000;
const NOW = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();
let n = 0;
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`;

// ── the 2026 grid (FIA entry list) ─────────────────────────────────────────────────────────────
const TEAMS: Team[] = [
  ['mclaren', 'McLaren'], ['mercedes', 'Mercedes'], ['red_bull', 'Red Bull Racing'], ['ferrari', 'Ferrari'], ['williams', 'Williams'],
  ['rb', 'Racing Bulls'], ['aston_martin', 'Aston Martin'], ['haas', 'Haas'], ['audi', 'Audi'], ['alpine', 'Alpine'], ['cadillac', 'Cadillac'],
].map(([i, name]) => ({ id: i, name }));
const GRID: [string, string, string][] = [
  ['norris', 'Lando Norris', 'mclaren'], ['piastri', 'Oscar Piastri', 'mclaren'],
  ['russell', 'George Russell', 'mercedes'], ['antonelli', 'Kimi Antonelli', 'mercedes'],
  ['max_verstappen', 'Max Verstappen', 'red_bull'], ['hadjar', 'Isack Hadjar', 'red_bull'],
  ['leclerc', 'Charles Leclerc', 'ferrari'], ['hamilton', 'Lewis Hamilton', 'ferrari'],
  ['albon', 'Alexander Albon', 'williams'], ['sainz', 'Carlos Sainz', 'williams'],
  ['lawson', 'Liam Lawson', 'rb'], ['arvid_lindblad', 'Arvid Lindblad', 'rb'],
  ['alonso', 'Fernando Alonso', 'aston_martin'], ['stroll', 'Lance Stroll', 'aston_martin'],
  ['ocon', 'Esteban Ocon', 'haas'], ['bearman', 'Oliver Bearman', 'haas'],
  ['hulkenberg', 'Nico Hülkenberg', 'audi'], ['bortoleto', 'Gabriel Bortoleto', 'audi'],
  ['gasly', 'Pierre Gasly', 'alpine'], ['colapinto', 'Franco Colapinto', 'alpine'],
  ['perez', 'Sergio Pérez', 'cadillac'], ['bottas', 'Valtteri Bottas', 'cadillac'],
];
const DRIVERS: Driver[] = GRID.map(([i, name, teamId]) => ({ id: i, name, teamId }));

export const db: Record<string, Row[]> = {
  profiles: [], seasons: [], teams: [], drivers: [], weekends: [], weekend_entries: [], sessions: [], questions: [], options: [], picks: [],
  pick_confirmations: [], groups: [], memberships: [], scores: [], reveals: [], season_questions: [], season_options: [], season_picks: [], season_scores: [],
  autopilot_runs: [], friendships: [], survivor_picks: [], battles: [],
};

// ── made-up players ──────────────────────────────────────────────────────────────────────────
const FRIENDS = [ME, ...['Priya', 'Tom', 'Zara', 'Marco', 'Lena'].map(() => id())];
['You', 'Priya', 'Tom', 'Zara', 'Marco', 'Lena'].forEach((name, i) => {
  db.profiles.push({ id: FRIENDS[i], display_name: name, username: name.toLowerCase() + (i ? '' : '_demo'), is_admin: i === 0, spoiler_free: true, push_token: null, name_set: true, showcase: i === 0 ? [] : [['send_it', 'podium'], ['push'], ['podium', 'regular', 'send_it'], [], ['regular']][i - 1],
    ...[{ livery: 'racing_red', helmet: 'stripe', car_number: 7, tagline: null, fav_driver: null }, { livery: 'purple_sector', helmet: 'crown', car_number: 16, tagline: 'Purple sectors only', fav_driver: 'leclerc' }, { livery: 'gold_rush', helmet: 'star', car_number: 22, tagline: 'Sent it. Again.', fav_driver: 'verstappen' }, { livery: 'papaya', helmet: 'arrow', car_number: 4, tagline: 'Papaya rules', fav_driver: 'norris' }, { livery: 'british_green', helmet: 'split', car_number: 14, tagline: null, fav_driver: 'alonso' }, { livery: 'electric_blue', helmet: 'halo', car_number: 23, tagline: 'Lights out and away we go', fav_driver: null }][i] });
  Object.assign(db.profiles[db.profiles.length - 1], [
    { card_art: 'helmet', card_pattern: 'stripes', card_effect: 'none', card_title: null },
    { card_art: 'car', card_pattern: 'circuit', card_effect: 'glow', card_title: 'send_it_merchant' },
    { card_art: 'roundel', card_pattern: 'speed', card_effect: 'streaks', card_title: 'podium_prophet' },
    { card_art: 'car', card_pattern: 'kerb', card_effect: 'sparks', card_title: 'ever_present' },
    { card_art: 'helmet', card_pattern: 'hex', card_effect: 'rain', card_title: null },
    { card_art: 'roundel', card_pattern: 'flag', card_effect: 'shimmer', card_title: null },
  ][i]);
});
// made-up earlier rounds (demo players only), so profiles show different career levels
const PAST_XP = [26, 120, 60, 90, 18, 45]; // rough points per section for each player
FRIENDS.forEach((u, i) => {
  for (let r = 0; r < 40; r++) {
    const sid = `past-${r}`;
    const pts = Math.round(PAST_XP[i] * (0.5 + ((r * 7 + i * 3) % 10) / 10));
    const hit = (k: number) => ({ questionId: `pq${r}-${k}`, optionId: 'o', correct: (r + k + i) % 3 !== 0, isPush: k === 0, void: false, share: k === 1 ? 0.1 : 0.5, points: 0 });
    db.scores.push({ session_id: sid, weekend_id: `past-w${Math.floor(r / 2)}`, group_id: null, user_id: u, points: pts, correct: 3, bold_correct: 1, exact_podiums: r % 9 === i ? 1 : 0, first_pick_at: '2026-03-01T12:00:00Z', breakdown: [0, 1, 2, 3].map(hit) });
    if (i === 0) db.reveals.push({ user_id: ME, session_id: sid, revealed_at: '2026-03-01T12:00:00Z' });
  }
});

// Priya is already a friend; Zara has sent you a request
for (const [other, status, by] of [[FRIENDS[1], 'accepted', FRIENDS[1]], [FRIENDS[3], 'pending', FRIENDS[3]]] as const) {
  const [ua, ub] = [ME, other].sort();
  db.friendships.push({ user_a: ua, user_b: ub, requested_by: by, status });
}

// weekly battles with Priya in the last few weeks (none yet this week: pick one)
[3, 2, 1].forEach((back, i) => {
  const [user_a, user_b] = [ME, FRIENDS[1]].sort();
  db.battles.push({ week: weekOf(new Date(Date.now() - back * 7 * 86_400_000).toISOString()), user_a, user_b, started_by: i % 2 ? ME : FRIENDS[1], created_at: new Date().toISOString() });
});

const GROUP = id();
db.groups.push({ id: GROUP, name: 'The Pit Wall', invite_code: 'PITW4L', created_by: ME, created_at: '2026-02-20T12:00:00Z' });
FRIENDS.forEach((u, i) => db.memberships.push({ group_id: GROUP, user_id: u, role: i === 0 ? 'owner' : 'member', joined_at: '2026-02-20T12:00:00Z', left_at: null }));

const S2026 = id();
const S2027 = id();
db.seasons.push({ id: S2026, year: 2026, name: '2026', starts_at: '2026-03-06T00:00:00Z', ends_at: '2026-12-07T00:00:00Z' });
db.seasons.push({ id: S2027, year: 2027, name: '2027', starts_at: '2027-03-12T00:00:00Z', ends_at: '2027-12-13T00:00:00Z' });
TEAMS.forEach((t) => db.teams.push({ ...t }));
DRIVERS.forEach((d) => db.drivers.push({ id: d.id, name: d.name, aliases: [], number: null, code: null }));

/** A weekend and its sessions; with `card`, its Weekend Card too. */
function addWeekend(seasonId: string, round: number, name: string, circuit: string, sprint: boolean, sessions: Partial<Record<Section, string>>, card?: Omit<WeekendDef, 'name' | 'sprint' | 'drivers' | 'teams'>) {
  const wid = id();
  db.weekends.push({ id: wid, season_id: seasonId, round, name, circuit, sprint, status: card ? 'published' : 'draft', cancelled: false, cancel_reason: null, auto_key: null, simulated: false });
  const sessionIds = {} as Record<Section, string>;
  const ends: Record<Section, number> = { sprint_qualifying: 50, sprint: 45, qualifying: 65, race: 120 };
  for (const [kind, start] of Object.entries(sessions) as [Section, string][]) {
    const sid = id();
    sessionIds[kind] = sid;
    db.sessions.push({ id: sid, weekend_id: wid, kind, scheduled_start: start, moved_start: null, locked_early_at: null, locks_at: start, ends_at: iso(Date.parse(start) + ends[kind] * 60_000), status: 'open', cancelled: false, settled_at: null });
  }
  const stored: StoredQuestion[] = [];
  if (card) {
    DRIVERS.forEach((d) => db.weekend_entries.push({ weekend_id: wid, driver_id: d.id, team_id: d.teamId }));
    buildWeekendCard({ ...card, name, sprint, drivers: DRIVERS, teams: TEAMS }).forEach((def, sort) => {
      const qid = id();
      const optionIds: Record<string, string> = {};
      db.questions.push({
        id: qid, weekend_id: wid, session_id: sessionIds[def.section], scored_session_id: sessionIds[scoringSection(def)], key: def.key, kind: def.kind, prompt: def.prompt, sort,
        pushable: def.pushable, admin_confirm_only: def.adminConfirmOnly, min_sources: def.minSources, multi_correct: !!def.multiCorrect, picks_allowed: def.picks ?? 1,
        ordered: !!def.ordered, order_bonus: def.orderBonus ?? 0, about: def.about ?? [], is_weekend: !!def.weekend, status: 'open', correct_option_ids: [], void_option_ids: [], void_reason: null,
        needs_admin: false,
      });
      def.options.forEach((o, i) => {
        const oid = id();
        optionIds[o.key] = oid;
        db.options.push({ id: oid, question_id: qid, key: o.key, label: o.label, points: o.points, push_penalty: o.pushPenalty, sort: i });
      });
      stored.push({ id: qid, def, optionIds, locksAt: sessions[def.section]! });
    });
  }
  return { wid, sessionIds, stored };
}

// ── 2026, round 23 (Jolpica's numbering after the Bahrain and Saudi cancellations): Abu Dhabi, the finale ───────────────────────────────────────────
const finale = addWeekend(S2026, 23, 'Abu Dhabi Grand Prix', 'Yas Marina Circuit', false,
  { qualifying: '2026-12-05T14:00:00Z', race: '2026-12-06T13:00:00Z' },
  { teammateBattles: [['leclerc', 'hamilton'], ['russell', 'antonelli']], q3Watch: ['alonso'], stageWatch: { id: 'alonso', stage: 'q2' }, q1Watch: ['stroll', 'colapinto', 'bottas', 'perez'], topTenWatch: ['hadjar'] });
// your friends have started: four have qualifying picks in, two have confirmed
const rnd = (s: number) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };
for (const [ui, u] of FRIENDS.slice(1).entries()) {
  for (const q of finale.stored.filter((x) => x.def.section === 'qualifying' && (x.def.picks ?? 1) === 1)) {
    if (ui === 3) break;
    const keys = Object.keys(q.optionIds);
    db.picks.push({ user_id: u, question_id: q.id, slot: 1, option_id: q.optionIds[keys[Math.floor(rnd(ui * 17 + q.def.key.length) * keys.length)]], weekend_id: finale.wid, session_id: finale.sessionIds.qualifying, is_push: false, picked_at: iso(NOW - 20 * H) });
  }
}
FRIENDS.slice(1, 3).forEach((u) => db.pick_confirmations.push({ user_id: u, session_id: finale.sessionIds.qualifying, confirmed_at: iso(NOW - 10 * H) }));

// ── 2027: the calendar has 24 rounds; the opener is Bahrain, 12–14 March, a sprint weekend ──────
addWeekend(S2027, 1, 'Bahrain Grand Prix', 'Bahrain International Circuit', true,
  { sprint_qualifying: '2027-03-12T15:30:00Z', sprint: '2027-03-13T11:00:00Z', qualifying: '2027-03-13T15:00:00Z', race: '2027-03-14T15:00:00Z' });

// ── season picks ─────────────────────────────────────────────────────────────────────────────
// 2026: made before the season, locked since round 1 — settled a week after Abu Dhabi
buildSeasonQuestions(DRIVERS, TEAMS).forEach((def, sort) => {
  const qid = id();
  db.season_questions.push({ id: qid, season_id: S2026, key: def.key, kind: def.kind, prompt: def.prompt, sort, opens_at: '2026-01-20T00:00:00Z', locks_at: '2026-03-08T04:00:00Z', status: 'open', correct_option_ids: [] });
  const opts = def.options.map((o, i) => { const oid = id(); db.season_options.push({ id: oid, question_id: qid, key: o.key, label: o.label, points: o.points, sort: i }); return { oid, key: o.key }; });
  FRIENDS.forEach((u, i) => {
    const pick = def.key === 'wdc' ? ['norris', 'max_verstappen', 'russell', 'leclerc', 'piastri', 'antonelli'][i]
      : def.key === 'wcc' ? ['mclaren', 'mercedes', 'mercedes', 'ferrari', 'mclaren', 'red_bull'][i]
      : def.key === 'winners' ? ['4_5', '6_7', '4_5', '1_3', '6_7', '4_5'][i] : ['no', 'yes', 'no', 'no', 'yes', 'no'][i];
    db.season_picks.push({ user_id: u, question_id: qid, option_id: opts.find((o) => o.key === pick)!.oid, season_id: S2026, picked_at: `2026-02-${String(10 + i).padStart(2, '0')}T12:00:00Z` });
  });
});
// 2027: open once the 2027 entry list is confirmed (usually January), closing at the Bahrain race
buildSeasonQuestions(DRIVERS, TEAMS).forEach((def, sort) => {
  const qid = id();
  db.season_questions.push({ id: qid, season_id: S2027, key: def.key, kind: def.kind, prompt: def.prompt, sort, opens_at: '2027-01-15T00:00:00Z', locks_at: '2027-03-14T15:00:00Z', status: 'open', correct_option_ids: [] });
  def.options.forEach((o, i) => db.season_options.push({ id: id(), question_id: qid, key: o.key, label: o.label, points: o.points, sort: i }));
});

// The Pit Wall's 2026 game points so far (made-up players, 23 rounds of picks)
const SO_FAR = [1840, 1975, 1702, 2031, 1655, 1888];
for (const group of [null, GROUP]) {
  FRIENDS.forEach((u, i) => db.season_scores.push({ season_id: S2026, group_id: group, user_id: u, points: SO_FAR[i], correct: Math.round(SO_FAR[i] / 14), bold_correct: 8 + i * 3, first_pick_at: '2026-02-20T12:00:00Z', breakdown: [] }));
}

// the OUTSIDE LINE bank as the admin sees it: every question checked against the history database
db.ol_questions = QUESTIONS.map((q) => ({ key: q.key, active: true, verified_at: iso(NOW - 3 * H), verify_note: q.pending?.length ? `Pending until the season is final: ${q.pending.join(', ')}` : null }));

db.autopilot_runs = [{ ran_at: iso(NOW - 6 * 60_000), ok: true, log: ['calendar 2026: 23 rounds', 'R23 Abu Dhabi Grand Prix: card built and published', 'calendar 2027: 24 rounds', 'bank check: 27/27 agree'] }];

/**
 * "Simulate the weekend" (Race control, demo only): play out Abu Dhabi with a made-up result so
 * every results screen can be previewed. Everything it produces is labelled SIMULATED.
 */
export function simulateWeekend() {
  const w = db.weekends.find((x) => x.id === finale.wid)!;
  if (w.simulated) return 'already simulated';
  const now = Date.now();
  // everyone else fills in their card
  for (const [ui, u] of FRIENDS.entries()) {
    const pushed = new Set<string>();
    for (const q of finale.stored) {
      const keys = Object.keys(q.optionIds);
      const mine = db.picks.filter((p) => p.user_id === u && p.question_id === q.id);
      if (mine.length >= (q.def.picks ?? 1)) continue;
      const choices = q.def.kind === 'podium' ? ['norris', 'max_verstappen', ['antonelli', 'piastri', 'russell'][ui % 3]] : [keys[Math.floor(rnd(ui * 31 + q.def.key.length * 3) * keys.length)]];
      choices.forEach((k, si) => {
        if (mine.some((p) => p.slot === si + 1)) return;
        const push = !pushed.has(q.def.section) && q.def.pushable && rnd(ui * 3 + q.def.key.length) < 0.2 && !db.picks.some((p) => p.user_id === u && p.session_id === finale.sessionIds[q.def.section] && p.is_push);
        if (push) pushed.add(q.def.section);
        db.picks.push({ user_id: u, question_id: q.id, slot: si + 1, option_id: q.optionIds[k], weekend_id: finale.wid, session_id: finale.sessionIds[q.def.section], is_push: push, picked_at: iso(now - 60_000) });
      });
    }
  }
  // a made-up classification (SIMULATED — not a real result)
  const order = ['max_verstappen', 'norris', 'antonelli', 'russell', 'piastri', 'leclerc', 'hamilton', 'hadjar', 'alonso', 'sainz', 'albon', 'gasly', 'lawson', 'bearman', 'ocon', 'hulkenberg', 'bortoleto', 'stroll', 'arvid_lindblad', 'colapinto', 'perez', 'bottas'];
  const quali: ClassifiedRow[] = ['norris', 'max_verstappen', ...order.filter((x) => !['norris', 'max_verstappen'].includes(x))].map((driverId, i) => ({ driverId, position: i + 1, status: 'finished', q3Ms: i < 10 ? 82_600 + i * 110 : null }));
  const race: ClassifiedRow[] = order.map((driverId, i) => ({
    driverId, position: i + 1, status: i >= 20 ? 'dnf' : 'finished', grid: quali.find((q) => q.driverId === driverId)!.position,
    retiredLap: i >= 20 ? 14 + i : null, bestLapMs: 86_400 + ((i * 7) % 22) * 37,
  }));
  const data: WeekendData = { qualifying: { classification: quali }, race: { classification: race, raceControl: [{ at: 't', category: 'SafetyCar', message: 'VIRTUAL SAFETY CAR DEPLOYED' }], stints: [{ driverId: 'norris', compound: 'MEDIUM', lapStart: 1, lapEnd: 58 }] } };
  const teamOf = (d: string) => DRIVERS.find((x) => x.id === d)?.teamId;
  for (const section of ['qualifying', 'race'] as Section[]) {
    const s = db.sessions.find((x) => x.id === finale.sessionIds[section])!;
    Object.assign(s, { locks_at: iso(now - 2 * H), ends_at: iso(now - 4 * H) }); // the real timetable stays as it is
    const qs = finale.stored.filter((q) => scoringSection(q.def) === section).map((q) => ({ ...q, locksAt: iso(now - 2 * H) }));
    const reports = [
      ...reportsFromSource('openf1', qs, data, teamOf, iso(now)), ...reportsFromSource('jolpica', qs, data, teamOf, iso(now)),
      ...qs.filter((q) => q.def.adminConfirmOnly).map((q) => ({ questionId: q.id, source: 'admin', answer: [q.optionIds.norris], isAdmin: true, createdAt: iso(now) })),
    ];
    const picks = db.picks.filter((p) => qs.some((q) => q.id === p.question_id)).map((p) => ({ userId: p.user_id as string, questionId: p.question_id as string, optionId: p.option_id as string, isPush: p.is_push as boolean, slot: p.slot as number, pickedAt: iso(now - 3 * H) }));
    const out = settleSection({ questions: qs, reports, data, entryList: DRIVERS.map((d) => d.id), picks, groups: [{ groupId: GROUP, members: FRIENDS.map((userId) => ({ userId, joinedAt: '2026-02-20T12:00:00Z' })) }], endsAt: iso(now - 4 * H), now: new Date(now) });
    if (!out.complete) throw new Error(`simulation: ${section} did not settle (${out.blocked})`);
    for (const o of out.outcomes) Object.assign(db.questions.find((q) => q.id === o.id)!, { status: o.state, correct_option_ids: o.correctOptionIds, void_option_ids: o.voidOptionIds });
    for (const sc of out.scores) db.scores.push({ session_id: s.id, weekend_id: finale.wid, group_id: sc.groupId, user_id: sc.userId, points: sc.points, correct: sc.correct, bold_correct: sc.boldCorrect, exact_podiums: sc.exactPodiums, first_pick_at: sc.firstPickAt, breakdown: sc.picks });
    Object.assign(s, { status: 'settled', settled_at: iso(now) });
  }
  Object.assign(w, { status: 'settled', simulated: true });
  return 'Abu Dhabi simulated (made-up result). Open the weekend to see the results screens';
}

export const demoSession = { access_token: 'demo', refresh_token: 'demo', expires_in: 3600, token_type: 'bearer', user: { id: ME, email: 'demo@grandpix.app' } };
export { id as newId };
