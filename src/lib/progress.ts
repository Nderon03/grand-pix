/**
 * XP and the career ladder — worked out only from settled scores (your global-league score rows),
 * so they can never show anything that didn't happen, and anyone's can be worked out the same way.
 *
 * Each level is a lap: you start on the grid, go round, and take the chequered flag into the next
 * level. The last level, Legend, keeps going: every lap after that is a Legend lap (★).
 * Pure functions; see __tests__/progress.test.ts.
 */
import type { ScoreRow } from './types';

// ── XP ──────────────────────────────────────────────────────────────────────────────────────
export const XP_PER_SECTION = 20; // turning up: a settled section you picked in
export const XP_PER_SEND_IT = 10; // a long shot landed (a right pick hardly anyone made)
export const XP_PER_PUSH = 15; // a Push Lap that landed
export const XP_PER_PODIUM = 25; // an exact podium

/** XP for one section: turning up, the points you scored (never negative) and the highlights. */
export function sectionXp(row: Pick<ScoreRow, 'points' | 'exact_podiums' | 'breakdown'>): number {
  const live = row.breakdown.filter((b) => !b.void);
  const sendIts = live.filter((b) => b.correct && b.share <= 0.25).length;
  const push = live.some((b) => b.isPush && b.correct);
  return XP_PER_SECTION + Math.max(0, row.points) + XP_PER_SEND_IT * sendIts + (push ? XP_PER_PUSH : 0) + XP_PER_PODIUM * row.exact_podiums;
}

export const totalXp = (rows: ScoreRow[]) => rows.filter((r) => r.group_id === null).reduce((n, r) => n + sectionXp(r), 0);

// ── The career: one lap per level ──────────────────────────────────────────────────────────
export const LEVELS = [
  { title: 'Karting', xp: 0 },
  { title: 'Formula 4', xp: 150 },
  { title: 'Formula 3', xp: 400 },
  { title: 'Formula 2', xp: 750 },
  { title: 'F1 Rookie', xp: 1200 },
  { title: 'Points Scorer', xp: 1800 },
  { title: 'Podium Regular', xp: 2600 },
  { title: 'Race Winner', xp: 3600 },
  { title: 'World Champion', xp: 4800 },
  { title: 'Legend', xp: 6300 },
] as const;
/** After Legend, every this much XP is another Legend lap. */
export const LEGEND_LAP = 1500;
/** The marshal posts on each lap's track (the bar's sectors). */
export const SECTORS = 3;

/** How the helmet border looks: it gets better every two levels; Legend's is chequered. */
export type Border = 'none' | 'bronze' | 'silver' | 'gold' | 'purple' | 'chequered';
export const BORDER_COLOR: Record<Border, string> = {
  none: '#3A3C48', bronze: '#D2925A', silver: '#C7CBD3', gold: '#F5C451', purple: '#B07CFF', chequered: '#F2F2F5',
};
const BORDERS: Border[] = ['none', 'none', 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold', 'purple', 'chequered'];

export interface LevelInfo {
  level: number; // 1-based
  title: string;
  xp: number;
  floor: number;
  /** XP at the finish line of this lap (null never: Legend laps keep going) */
  next: number;
  nextTitle: string;
  /** 0–1 round this lap */
  progress: number;
  /** sectors completed on this lap (0–SECTORS) */
  sectors: number;
  toNext: number;
  /** Legend laps completed after reaching Legend */
  legendLaps: number;
  border: Border;
}

export function levelFor(xp: number): LevelInfo {
  const x = Math.max(0, Math.floor(xp));
  let i = 0;
  while (i + 1 < LEVELS.length && x >= LEVELS[i + 1].xp) i++;
  const top = i === LEVELS.length - 1;
  const legendLaps = top ? Math.floor((x - LEVELS[i].xp) / LEGEND_LAP) : 0;
  const floor = top ? LEVELS[i].xp + legendLaps * LEGEND_LAP : LEVELS[i].xp;
  const next = top ? floor + LEGEND_LAP : LEVELS[i + 1].xp;
  const progress = (x - floor) / (next - floor);
  return {
    level: i + 1,
    title: LEVELS[i].title,
    xp: x,
    floor,
    next,
    nextTitle: top ? `Legend lap ${legendLaps + 1}` : LEVELS[i + 1].title,
    progress,
    sectors: Math.min(SECTORS, Math.floor(progress * SECTORS)),
    toNext: next - x,
    legendLaps,
    border: BORDERS[i],
  };
}

// ── Head to head: two players, the weekends you both played ─────────────────────────────────
export interface HeadToHead { weekends: number; mine: number; theirs: number; tied: number }

export function headToHead(me: ScoreRow[], them: ScoreRow[]): HeadToHead {
  const byWeekend = (rows: ScoreRow[]) => {
    const m = new Map<string, number>();
    for (const r of rows) if (r.group_id === null) m.set(r.weekend_id, (m.get(r.weekend_id) ?? 0) + r.points);
    return m;
  };
  const a = byWeekend(me);
  const b = byWeekend(them);
  const out: HeadToHead = { weekends: 0, mine: 0, theirs: 0, tied: 0 };
  for (const [w, pa] of a) {
    const pb = b.get(w);
    if (pb === undefined) continue;
    out.weekends++;
    if (pa > pb) out.mine++;
    else if (pb > pa) out.theirs++;
    else out.tied++;
  }
  return out;
}

/** The numbers on the back of a card (from their global score rows). */
export function backStats(all: ScoreRow[]): { label: string; value: string }[] {
  const rows = all.filter((r) => r.group_id === null);
  const picks = rows.flatMap((r) => r.breakdown.filter((b) => !b.void));
  const byWeekend = new Map<string, number>();
  for (const r of rows) byWeekend.set(r.weekend_id, (byWeekend.get(r.weekend_id) ?? 0) + r.points);
  return [
    { label: 'Points', value: String(rows.reduce((n, r) => n + r.points, 0)) },
    { label: 'Weekends', value: String(byWeekend.size) },
    { label: 'Hit rate', value: picks.length ? `${Math.round((picks.filter((b) => b.correct).length / picks.length) * 100)}%` : '–' },
    { label: 'Best weekend', value: byWeekend.size ? `${Math.max(...byWeekend.values())} pts` : '–' },
    { label: 'Send Its landed', value: String(picks.filter((b) => b.correct && b.share <= 0.25).length) },
    { label: 'Exact podiums', value: String(rows.reduce((n, r) => n + r.exact_podiums, 0)) },
  ];
}
