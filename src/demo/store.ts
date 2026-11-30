/**
 * DEMO MODE (EXPO_PUBLIC_DEMO=1): the whole app runs against an in-memory copy of the database, so
 * it can be tried and screenshotted before a Supabase project exists. Nothing leaves the device.
 *
 * The data is built with the real game engine: cards from the templates, and the finished weekend
 * scored by the real settle function. Drivers and teams are made up.
 */
import { buildSeasonQuestions, buildWeekendCard, scoringSection, type WeekendDef } from '@game/templates.ts';
import { settleSection, reportsFromSource, type StoredQuestion } from '@game/settle.ts';
import type { ClassifiedRow, WeekendData } from '@game/rules.ts';
import type { Driver, Section, Team } from '@game/types.ts';

type Row = Record<string, unknown>;
export const ME = '00000000-0000-4000-8000-000000000001';
const H = 3_600_000;
const NOW = Date.now();
const iso = (ms: number) => new Date(ms).toISOString();
let n = 0;
const id = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`;

const TEAMS: Team[] = [
  ['apex', 'Apex Racing'], ['vortex', 'Vortex GP'], ['meridian', 'Meridian'], ['kestrel', 'Kestrel'], ['halcyon', 'Halcyon Motorsport'],
  ['ironbark', 'Ironbark'], ['solent', 'Solent Racing'], ['quasar', 'Quasar'], ['tundra', 'Tundra F1 Team'], ['lumen', 'Lumen'], ['corsa', 'Corsa Nova'],
].map(([i, name]) => ({ id: i, name }));
const NAMES = [
  'Alex Moreau', 'Kai Lindqvist', 'Mateo Ruiz', 'Jonah Pike', 'Theo Varga', 'Luca Benedetti', 'Sam Okafor', 'Ivan Petrov', 'Oscar Hale', 'Ren Takeda', 'Felix Brandt',
  'Noah Castell', 'Leo Duarte', 'Max Arden', 'Emil Strand', 'Rafa Quinn', 'Jules Marchand', 'Niko Salo', 'Dante Rossi', 'Hugo Weller', 'Aaron Blake', 'Yuki Hayashi',
];
const DRIVERS: Driver[] = NAMES.map((name, i) => ({ id: name.toLowerCase().replace(/ /g, '_'), name, teamId: TEAMS[Math.floor(i / 2)].id }));
const D = (i: number) => DRIVERS[i].id;

export const db: Record<string, Row[]> = {
  profiles: [], seasons: [], teams: [], drivers: [], weekends: [], weekend_entries: [], sessions: [], questions: [], options: [], picks: [],
  pick_confirmations: [], groups: [], memberships: [], scores: [], reveals: [], season_questions: [], season_options: [], season_picks: [], season_scores: [],
};

const FRIENDS = [ME, ...['Priya', 'Tom', 'Zara', 'Marco', 'Lena'].map(() => id())];
['You', 'Priya', 'Tom', 'Zara', 'Marco', 'Lena'].forEach((name, i) => {
  db.profiles.push({ id: FRIENDS[i], display_name: name, username: name.toLowerCase() + (i ? '' : '_demo'), is_admin: i === 0, spoiler_free: true, push_token: null, name_set: true });
});
const SEASON = id();
db.seasons.push({ id: SEASON, year: 2027, name: '2027', starts_at: iso(NOW - 30 * 24 * H), ends_at: iso(NOW + 300 * 24 * H) });
TEAMS.forEach((t) => db.teams.push({ ...t }));
DRIVERS.forEach((d) => db.drivers.push({ id: d.id, name: d.name, aliases: [], number: null }));
const GROUP = id();
db.groups.push({ id: GROUP, name: 'The Pit Wall', invite_code: 'PITW4L', created_by: ME, created_at: iso(NOW - 20 * 24 * H) });
FRIENDS.forEach((u, i) => db.memberships.push({ group_id: GROUP, user_id: u, role: i === 0 ? 'owner' : 'member', joined_at: iso(NOW - 20 * 24 * H), left_at: null }));

function weekendDef(sprint: boolean): WeekendDef {
  return { name: '', sprint, drivers: DRIVERS, teams: TEAMS, teammateBattles: [[D(0), D(1)], [D(4), D(5)]], q3Watch: [D(11)], q1Watch: [D(14), D(16), D(18), D(20)], topTenWatch: [D(9)] };
}

/** Write a Weekend Card into the store. `starts` = hours from now for each section. */
function addWeekend(round: number, name: string, sprint: boolean, starts: Partial<Record<Section, number>>) {
  const wid = id();
  db.weekends.push({ id: wid, season_id: SEASON, round, name, sprint, status: 'published', cancelled: false, cancel_reason: null, auto_key: null });
  DRIVERS.forEach((d) => db.weekend_entries.push({ weekend_id: wid, driver_id: d.id, team_id: d.teamId }));
  const sessionIds = {} as Record<Section, string>;
  for (const [kind, h] of Object.entries(starts) as [Section, number][]) {
    const sid = id();
    sessionIds[kind] = sid;
    db.sessions.push({ id: sid, weekend_id: wid, kind, scheduled_start: iso(NOW + h * H), moved_start: null, locked_early_at: null, locks_at: iso(NOW + h * H), ends_at: iso(NOW + (h + 1.5) * H), status: 'open', cancelled: false, settled_at: null });
  }
  const stored: StoredQuestion[] = [];
  buildWeekendCard({ ...weekendDef(sprint), name }).forEach((def, sort) => {
    const qid = id();
    const optionIds: Record<string, string> = {};
    db.questions.push({
      id: qid, weekend_id: wid, session_id: sessionIds[def.section], scored_session_id: sessionIds[scoringSection(def)], key: def.key, kind: def.kind, prompt: def.prompt, sort,
      pushable: def.pushable, admin_confirm_only: def.adminConfirmOnly, min_sources: def.minSources, multi_correct: !!def.multiCorrect, picks_allowed: def.picks ?? 1,
      ordered: !!def.ordered, order_bonus: def.orderBonus ?? 0, about: def.about ?? [], is_weekend: !!def.weekend, status: 'open', correct_option_ids: [], void_option_ids: [], void_reason: null,
    });
    def.options.forEach((o, i) => {
      const oid = id();
      optionIds[o.key] = oid;
      db.options.push({ id: oid, question_id: qid, key: o.key, label: o.label, points: o.points, push_penalty: o.pushPenalty, sort: i });
    });
    stored.push({ id: qid, def, optionIds, locksAt: iso(NOW + starts[def.section]! * H) });
  });
  return { wid, sessionIds, stored };
}

// ── Round 1: finished and scored by the real engine ─────────────────────────────────────────
{
  const r1 = addWeekend(1, 'Desert Grand Prix', false, { qualifying: -9 * 24, race: -8 * 24 });
  const order = DRIVERS.map((d) => d.id);
  const quali: ClassifiedRow[] = order.map((driverId, i) => ({ driverId, position: i + 1, status: 'finished', q3Ms: i < 10 ? 89_000 + i * 140 : null }));
  const raceOrder = [D(2), D(0), D(4), ...order.filter((x) => ![D(2), D(0), D(4)].includes(x))];
  const race: ClassifiedRow[] = raceOrder.map((driverId, i) => ({
    driverId, position: i + 1, status: i >= 19 ? 'dnf' : 'finished', grid: order.indexOf(driverId) + 1,
    retiredLap: i >= 19 ? 10 + i : null, bestLapMs: 93_000 + ((i * 7) % 22) * 41, // all different, so fastest lap is never a tie
  }));
  const data: WeekendData = {
    qualifying: { classification: quali },
    race: { classification: race, raceControl: [{ at: 't', category: 'SafetyCar', message: 'SAFETY CAR DEPLOYED' }], stints: [{ driverId: D(0), compound: 'MEDIUM', lapStart: 1, lapEnd: 57 }] },
  };
  // everyone picked (deterministically), you included
  const rnd = (s: number) => { const x = Math.sin(s * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (const [ui, u] of FRIENDS.entries()) {
    const pushed = new Set<string>();
    for (const q of r1.stored) {
      const keys = q.def.options.map((o) => o.key);
      const prefer = (k: string) => (keys.includes(k) ? k : keys[0]);
      const choices = q.def.kind === 'podium' ? [D(0), D(2), D(4 + ui % 3)] : [rnd(ui * 31 + q.def.key.length) < 0.6 ? prefer(q.def.kind.includes('team') ? 'vortex' : D(ui % 3 === 0 ? 2 : 0)) : keys[Math.floor(rnd(ui + q.def.key.length * 7) * keys.length)]];
      choices.forEach((k, si) => {
        const push = !pushed.has(q.def.section) && q.def.pushable && rnd(ui * 3 + si + q.def.key.length) < 0.25;
        if (push) pushed.add(q.def.section);
        db.picks.push({ user_id: u, question_id: q.id, slot: si + 1, option_id: q.optionIds[k], weekend_id: r1.wid, session_id: r1.sessionIds[q.def.section], is_push: push, picked_at: iso(NOW - 10 * 24 * H + ui * 60_000) });
      });
    }
  }
  for (const section of ['qualifying', 'race'] as Section[]) {
    const qs = r1.stored.filter((q) => scoringSection(q.def) === section);
    const reports = [
      ...reportsFromSource('openf1', qs, data, (d) => DRIVERS.find((x) => x.id === d)?.teamId, iso(NOW)),
      ...reportsFromSource('jolpica', qs, data, (d) => DRIVERS.find((x) => x.id === d)?.teamId, iso(NOW)),
      ...qs.filter((q) => q.def.adminConfirmOnly).map((q) => ({ questionId: q.id, source: 'admin', answer: [q.optionIds[D(2)]], isAdmin: true, createdAt: iso(NOW) })),
    ];
    const picks = db.picks.filter((p) => qs.some((q) => q.id === p.question_id)).map((p) => ({ userId: p.user_id as string, questionId: p.question_id as string, optionId: p.option_id as string, isPush: p.is_push as boolean, slot: p.slot as number, pickedAt: p.picked_at as string }));
    const out = settleSection({ questions: qs, reports, data, entryList: DRIVERS.map((d) => d.id), picks, groups: [{ groupId: GROUP, members: FRIENDS.map((userId) => ({ userId, joinedAt: iso(NOW - 20 * 24 * H) })) }], endsAt: iso(NOW - 8 * 24 * H), now: new Date() });
    if (!out.complete) throw new Error(`demo data: ${section} did not settle (${out.blocked})`);
    for (const o of out.outcomes) Object.assign(db.questions.find((q) => q.id === o.id)!, { status: o.state, correct_option_ids: o.correctOptionIds, void_option_ids: o.voidOptionIds });
    for (const s of out.scores) {
      db.scores.push({ session_id: r1.sessionIds[section], weekend_id: r1.wid, group_id: s.groupId, user_id: s.userId, points: s.points, correct: s.correct, bold_correct: s.boldCorrect, exact_podiums: s.exactPodiums, first_pick_at: s.firstPickAt, breakdown: s.picks });
    }
    Object.assign(db.sessions.find((x) => x.id === r1.sessionIds[section])!, { status: 'settled', settled_at: iso(NOW - 8 * 24 * H) });
  }
  db.weekends.find((w) => w.id === r1.wid)!.status = 'settled';
}

// ── Round 2: this weekend — a sprint weekend, Sprint Qualifying already locked ─────────────────
{
  const r2 = addWeekend(2, 'Harbour City Grand Prix', true, { sprint_qualifying: -2, sprint: 20, qualifying: 26, race: 50 });
  // your friends have started picking; two have confirmed the Sprint
  for (const u of FRIENDS.slice(1)) {
    for (const q of r2.stored.filter((x) => x.def.section === 'sprint_qualifying')) {
      db.picks.push({ user_id: u, question_id: q.id, slot: 1, option_id: Object.values(q.optionIds)[FRIENDS.indexOf(u) % 3], weekend_id: r2.wid, session_id: r2.sessionIds.sprint_qualifying, is_push: false, picked_at: iso(NOW - 5 * H) });
    }
  }
  FRIENDS.slice(1, 3).forEach((u) => db.pick_confirmations.push({ user_id: u, session_id: r2.sessionIds.sprint, confirmed_at: iso(NOW - H) }));
  // the admin queue: Sprint Qualifying is only covered by one source, so its pole waits for a tap
  const sqPole = r2.stored.find((q) => q.def.key === 'sq_pole')!;
  Object.assign(db.questions.find((q) => q.id === sqPole.id)!, { needs_admin: true, needs_reason: 'Only one source so far after 6 hours', suggestion: [sqPole.optionIds[D(1)]] });
}

// ── Round 3: next weekend, normal format ────────────────────────────────────────────────────
addWeekend(3, 'Alpine Valley Grand Prix', false, { qualifying: 7 * 24 + 26, race: 7 * 24 + 50 });

// ── Season picks: open, closing at the next race ────────────────────────────────────────────
buildSeasonQuestions(DRIVERS, TEAMS).forEach((def, sort) => {
  const qid = id();
  db.season_questions.push({ id: qid, season_id: SEASON, key: def.key, kind: def.kind, prompt: def.prompt, sort, opens_at: iso(NOW - 20 * 24 * H), locks_at: iso(NOW + 50 * H), status: 'open', correct_option_ids: [] });
  def.options.forEach((o, i) => db.season_options.push({ id: id(), question_id: qid, key: o.key, label: o.label, points: o.points, sort: i }));
});

db.autopilot_runs = [{ ran_at: iso(NOW - 6 * 60_000), ok: true, log: ['calendar 2027: 24 rounds', 'R2 sprint_qualifying: 1 question not settled yet', 'R3 Alpine Valley Grand Prix: card due Monday'] }];

export const demoSession = { access_token: 'demo', refresh_token: 'demo', expires_in: 3600, token_type: 'bearer', user: { id: ME, email: 'demo@grandpix.app' } };
export { id as newId };
