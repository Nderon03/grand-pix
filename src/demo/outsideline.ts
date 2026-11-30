/** DEMO MODE for OUTSIDE LINE: today's lap from the real bank, a crowd of 40 made-up players. */
import { ENTITIES, QUESTIONS, type BankQuestion } from '@/outsideline/bank';
import { FINAL_CORNER, aliasesFor, norm, points } from '@/outsideline/logic';
import { ME, db } from './store';

const day = new Date().toISOString().slice(0, 10);
const plan = ['easy', 'easy', 'medium', 'medium', 'hard'] as const;
const rand = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const seed = Number(day.replace(/-/g, '')) % 997;
const lap: BankQuestion[] = plan.map((d, i) => {
  const pool = QUESTIONS.filter((q) => q.difficulty === d);
  return pool[(seed + i * 7) % pool.length];
}).filter((q, i, a) => a.indexOf(q) === i);
const byId = new Map(ENTITIES.map((e) => [e.id, e]));

// the crowd: answers weighted towards the obvious ones (fame²), some wrong
type A = { user: string; corner: number; entity: string | null; correct: boolean };
const answers: A[] = [];
lap.forEach((q, ci) => {
  const weights = q.answers.map((id) => (byId.get(id)?.fame ?? 1) ** 2);
  const sum = weights.reduce((a, b) => a + b, 0);
  for (let u = 0; u < 40; u++) {
    if (rand(u, ci + 1) < 0.12) { answers.push({ user: `crowd${u}`, corner: ci + 1, entity: null, correct: false }); continue; }
    let r = rand(u, ci + 11) * sum;
    const idx = weights.findIndex((w) => (r -= w) < 0);
    answers.push({ user: `crowd${u}`, corner: ci + 1, entity: q.answers[Math.max(0, idx)], correct: true });
  }
});

function scored(a: A) {
  if (!a.correct) return { share: null, points: 0 };
  const n = answers.filter((x) => x.corner === a.corner).length;
  const same = answers.filter((x) => x.corner === a.corner && x.correct && x.entity === a.entity).length;
  return points(same, n, 0, a.corner === FINAL_CORNER);
}
const top = (corner: number) => {
  const n = answers.filter((x) => x.corner === corner).length;
  const counts = new Map<string, number>();
  answers.filter((x) => x.corner === corner && x.correct).forEach((x) => counts.set(x.entity!, (counts.get(x.entity!) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c]) => ({ name: byId.get(id)!.name, count: c, share: Math.round((c / n) * 10_000) / 10_000 }));
};
const mine = (corner: number) => answers.find((x) => x.user === ME && x.corner === corner);

export const olEntities = () => ENTITIES.map((e) => ({ id: e.id, kind: e.kind, name: e.name, fame: e.fame, aliasList: aliasesFor(e, ENTITIES) }));

export function olRpc(fn: string, a: Record<string, unknown>): unknown {
  switch (fn) {
    case 'ol_today':
      return {
        day, players: 40 + (answers.some((x) => x.user === ME) ? 1 : 0),
        corners: lap.map((q, i) => {
          const m = mine(i + 1);
          return {
            corner: i + 1, difficulty: q.difficulty, category: q.category, kind: q.kind, prompt: q.prompt, pool: q.answers.length, final: i + 1 === FINAL_CORNER,
            mine: m ? { name: m.entity ? byId.get(m.entity)!.name : null, correct: m.correct, ...scored(m), provisional: false } : null,
          };
        }),
      };
    case 'ol_submit': {
      const corner = a.p_corner as number;
      const q = lap[corner - 1];
      if (mine(corner)) throw new Error('already_answered');
      const typed = norm(String(a.p_answer ?? ''));
      const e = typed ? ENTITIES.find((x) => x.kind === q.kind && (x.id === a.p_answer || aliasesFor(x, ENTITIES).includes(typed))) : undefined;
      const rec = { user: ME, corner, entity: e?.id ?? null, correct: !!e && q.answers.includes(e.id) };
      answers.push(rec);
      const s = scored(rec);
      return { correct: rec.correct, name: e?.name ?? (a.p_answer || null), points: s.points, share: s.share, answered: answers.filter((x) => x.corner === corner).length, provisional: false, top: top(corner), pool: q.answers.length, example: rec.correct ? null : byId.get(q.answers[0])!.name };
    }
    case 'ol_all_answers': {
      const corner = a.p_corner as number;
      const n = answers.filter((x) => x.corner === corner).length;
      return lap[corner - 1].answers.map((id) => {
        const c = answers.filter((x) => x.corner === corner && x.entity === id && x.correct).length;
        return { name: byId.get(id)!.name, count: c, share: Math.round((c / n) * 10_000) / 10_000 };
      }).sort((x, y) => y.count - x.count || x.name.localeCompare(y.name));
    }
    case 'ol_results': {
      const totals = new Map<string, number>();
      answers.forEach((x) => totals.set(x.user, (totals.get(x.user) ?? 0) + scored(x).points));
      const me = totals.get(ME) ?? 0;
      const all = [...totals.values()];
      return { day, final: false, players: totals.size, beaten: all.filter((t) => t < me).length, rank: 1 + all.filter((t) => t > me).length, total: me, streak: 1 };
    }
    case 'ol_week': {
      const totals = new Map<string, number>();
      answers.forEach((x) => totals.set(x.user, (totals.get(x.user) ?? 0) + scored(x).points));
      const friends = new Set(db.memberships.filter((m) => m.group_id === a.p_group).map((m) => m.user_id as string));
      const rows = [...totals.entries()].filter(([u]) => !a.p_group || friends.has(u) || u.startsWith('crowd') === false);
      // the group in the demo: you plus friends who "played" (borrow crowd totals for them)
      const named = db.profiles.filter((p) => p.id !== ME).map((p, i) => [p.id as string, totals.get(`crowd${i}`) ?? 0] as [string, number]);
      const list = (a.p_group ? [...rows.filter(([u]) => u === ME), ...named] : [...rows]).sort((x, y) => y[1] - x[1]);
      const name = (u: string) => (db.profiles.find((p) => p.id === u)?.display_name as string) ?? `Player ${u.replace('crowd', '')}`;
      return {
        week_start: day, players: list.length,
        me: totals.has(ME) ? { rank: list.findIndex(([u]) => u === ME) + 1, total: totals.get(ME), days: 1 } : null,
        leaders: list.slice(0, 20).map(([u, t], i) => ({ user_id: u, name: name(u), username: name(u).toLowerCase().replace(/[^a-z]/g, ''), total: t, days: 1, rank: i + 1 })),
      };
    }
    default:
      return undefined;
  }
}
