/**
 * DEMO MODE for BLITZ (name as many): games kept in memory, against made-up friends. A Blitz you
 * send gets "played" by a friend a few seconds after your turn, so the live result can be seen.
 * Same engine in Grand Pix and Booked It; each passes its own bank.
 */
export interface DemoBlitzBank {
  questions: { id: string; prompt: string; answers: string[] }[];
  /** what a typed answer matches (any name in the bank), or null */
  match: (q: { answers: string[] }, typed: string) => { id: string; name: string } | null;
  nameOf: (id: string) => string;
  me: string;
  friends: { id: string; name: string }[];
}

type Guess = { answer: string | null; raw: string; correct: boolean; at: number };
type Player = { user: string; name: string; joined: number; started: number | null; finished: number | null; guesses: Guess[] };
type Game = { id: string; code: string; q: number; created: number; players: Player[] };

const SECONDS = 60;
const games: Game[] = [];
let made = false;
const code = () => Math.random().toString(16).slice(2, 8).toUpperCase();

function fail(m: string): never { throw new Error(m); }
const done = (p: Player, now: number) => p.finished != null || (p.started != null && now > p.started + (SECONDS + 3) * 1000);
const score = (p: Player) => p.guesses.filter((g) => g.correct).length;
const state = (p: Player, now: number) => (done(p, now) ? 'done' : p.started ? 'playing' : 'waiting');

/** a friend plays: a share of the answers, a couple of misses */
function autoplay(bank: DemoBlitzBank, g: Game, p: Player, at: number, hit = 0.35) {
  const q = bank.questions[g.q];
  p.started = at; p.finished = at + SECONDS * 1000;
  q.answers.forEach((a, i) => { if ((i * 7 + p.name.length) % 10 < hit * 10) p.guesses.push({ answer: a, raw: bank.nameOf(a), correct: true, at: at + i * 1000 }); });
  p.guesses.push({ answer: null, raw: 'Not sure', correct: false, at: at + 30_000 });
}

function seed(bank: DemoBlitzBank) {
  if (made) return;
  made = true;
  const now = Date.now();
  const [a, b] = bank.friends;
  // a finished one you won, and one where a friend has played and it's your go
  const g1: Game = { id: 'demo-blitz-1', code: 'DEMO01', q: 0, created: now - 26 * 3_600_000, players: [] };
  const me1: Player = { user: bank.me, name: 'You', joined: g1.created, started: null, finished: null, guesses: [] };
  autoplay(bank, g1, me1, g1.created + 60_000, 0.5);
  const f1: Player = { user: a.id, name: a.name, joined: g1.created + 3_600_000, started: null, finished: null, guesses: [] };
  autoplay(bank, g1, f1, g1.created + 3_600_000, 0.3);
  g1.players.push(me1, f1);
  const g2: Game = { id: 'demo-blitz-2', code: 'DEMO02', q: 1 % bank.questions.length, created: now - 2 * 3_600_000, players: [] };
  const f2: Player = { user: b.id, name: b.name, joined: g2.created, started: null, finished: null, guesses: [] };
  autoplay(bank, g2, f2, g2.created + 60_000, 0.4);
  g2.players.push(f2, { user: bank.me, name: 'You', joined: now - 3_600_000, started: null, finished: null, guesses: [] });
  games.push(g1, g2);
}

function view(bank: DemoBlitzBank, g: Game) {
  const now = Date.now();
  const me = g.players.find((p) => p.user === bank.me);
  const iDone = !!me && done(me, now);
  const allDone = g.players.length === 2 && g.players.every((p) => done(p, now));
  const q = bank.questions[g.q];
  const got = new Set(g.players.flatMap((p) => p.guesses.filter((x) => x.correct).map((x) => x.answer)));
  return {
    id: g.id, code: g.code, created_at: new Date(g.created).toISOString(), seconds: SECONDS, pool: q.answers.length, mode: 'name_many',
    players: g.players.map((p) => ({
      user_id: p.user, name: p.name, me: p.user === bank.me, state: state(p, now), score: done(p, now) ? score(p) : null,
      guesses: p.user === bank.me || (iDone && done(p, now)) ? p.guesses.map((x) => ({ name: x.answer ? bank.nameOf(x.answer) : x.raw, correct: x.correct })) : null,
    })),
    can_join: !me && g.players.length < 2,
    prompt: me?.started != null || allDone ? q.prompt : null,
    started_at: me?.started != null ? new Date(me.started).toISOString() : null,
    server_now: new Date(now).toISOString(),
    finished: iDone,
    missed: iDone ? q.answers.filter((a) => !got.has(a)).slice(0, 12).map(bank.nameOf) : null,
  };
}

const find = (c: unknown) => games.find((g) => g.code === String(c ?? '').toUpperCase()) ?? fail('blitz_not_found');

export function blitzDemoRpc(bank: DemoBlitzBank, fn: string, a: Record<string, unknown>): unknown {
  seed(bank);
  const now = Date.now();
  switch (fn) {
    case 'blitz_create': {
      const used = new Set(games.map((g) => g.q));
      const free = bank.questions.map((_, i) => i).filter((i) => !used.has(i));
      const g: Game = { id: `demo-blitz-${games.length + 1}`, code: code(), q: free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * bank.questions.length), created: now, players: [] };
      g.players.push({ user: bank.me, name: 'You', joined: now, started: null, finished: null, guesses: [] });
      games.push(g);
      return { id: g.id, code: g.code };
    }
    case 'blitz_view': return view(bank, find(a.p_code));
    case 'blitz_start': {
      const g = find(a.p_code);
      let me = g.players.find((p) => p.user === bank.me);
      if (!me) {
        if (g.players.length >= 2) fail('blitz_full');
        me = { user: bank.me, name: 'You', joined: now, started: null, finished: null, guesses: [] };
        g.players.push(me);
      }
      me.started ??= now;
      return view(bank, g);
    }
    case 'blitz_guess': {
      const g = find(a.p_code);
      const me = g.players.find((p) => p.user === bank.me) ?? fail('blitz_not_started');
      if (!me.started) fail('blitz_not_started');
      if (done(me, now)) fail('blitz_time_up');
      const typed = String(a.p_answer ?? '').trim();
      if (!typed) return { correct: false, empty: true };
      const q = bank.questions[g.q];
      const hit = bank.match(q, typed);
      if (hit && q.answers.includes(hit.id)) {
        if (me.guesses.some((x) => x.correct && x.answer === hit.id)) return { correct: false, repeat: true, name: hit.name };
        me.guesses.push({ answer: hit.id, raw: typed, correct: true, at: now });
        return { correct: true, name: hit.name, score: score(me) };
      }
      me.guesses.push({ answer: null, raw: typed, correct: false, at: now });
      return { correct: false, name: hit?.name ?? typed };
    }
    case 'blitz_finish': {
      const g = find(a.p_code);
      const me = g.players.find((p) => p.user === bank.me);
      if (me?.started && me.finished == null) me.finished = Math.min(now, me.started + SECONDS * 1000);
      // a friend picks up the link a few seconds later
      if (g.players.length === 1) {
        const f = bank.friends[games.indexOf(g) % bank.friends.length];
        const p: Player = { user: f.id, name: f.name, joined: now, started: null, finished: null, guesses: [] };
        g.players.push(p);
        setTimeout(() => { p.started = Date.now(); }, 2500);
        setTimeout(() => autoplay(bank, g, p, Date.now() - SECONDS * 1000, 0.3), 9000);
      }
      return view(bank, g);
    }
    case 'blitz_mine':
      return games.filter((g) => g.players.some((p) => p.user === bank.me)).sort((x, y) => y.created - x.created).map((g) => {
        const me = g.players.find((p) => p.user === bank.me)!;
        const o = g.players.find((p) => p.user !== bank.me);
        return {
          code: g.code, created_at: new Date(g.created).toISOString(), my_state: state(me, now), my_score: done(me, now) ? score(me) : null,
          them: o ? { name: o.name, state: state(o, now), score: done(o, now) && done(me, now) ? score(o) : null } : null,
        };
      });
    default: return fail(`unknown ${fn}`);
  }
}
