/** OUTSIDE LINE — pure helpers (no React): name matching, rarity → animation tier, scoring, share text. */
import type { Entity, EntityKind } from './bank';

export const CORNERS = 5;
/** The last corner of the lap is worth double. */
export const FINAL_CORNER = 5;
/** Answers a corner needs before its points stop being "provisional". */
export const SETTLED_AT = 20;

/** Same rules as the server's ol_norm(). */
export function norm(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^ ?the /, '')
    .trim();
}

/**
 * Aliases an entity can be typed as: its full name, any listed alias, and its surname when no
 * other entity of the same kind shares it ("senna" works, "hill" doesn't).
 */
export function aliasesFor(e: Entity, all: Entity[]): string[] {
  const out = new Set([norm(e.name), ...(e.aliases ?? []).map(norm)]);
  if (e.kind === 'driver') {
    const last = norm(e.name).split(' ').pop()!;
    const clash = all.some((o) => o.id !== e.id && o.kind === 'driver' && norm(o.name).split(' ').pop() === last);
    if (!clash) out.add(last);
  }
  return [...out];
}

/** Type-ahead: matching names of the question's kind, by how well they match — never by fame. */
export function search(entities: (Entity & { aliasList?: string[] })[], kind: EntityKind, typed: string, limit = 6) {
  const t = norm(typed);
  if (t.length < 2) return [];
  const scored: [number, Entity][] = [];
  for (const e of entities) {
    if (e.kind !== kind) continue;
    let best = 0;
    for (const a of [norm(e.name), ...(e.aliasList ?? e.aliases ?? []).map(norm)]) {
      const s = a === t ? 4 : a.startsWith(t) ? 3 : a.split(' ').some((w) => w.startsWith(t)) ? 2 : t.length >= 3 && a.includes(t) ? 1 : 0;
      if (s > best) best = s;
    }
    if (best) scored.push([best, e]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map((x) => x[1]);
}

/**
 * Rarity → points, the same formula as the server:
 *   share  = (same answers + 10 × obviousness) / (everyone who answered + 10)
 *   points = 100 × (1 − share)², at least 10 for any correct answer; the Final Corner doubles it.
 */
export function points(same: number, answered: number, obviousness: number, finalCorner: boolean): { share: number; points: number } {
  const share = (same + 10 * obviousness) / (answered + 10);
  const p = Math.max(10, Math.round(100 * (1 - share) ** 2)) * (finalCorner ? 2 : 1);
  return { share: Math.round(share * 10_000) / 10_000, points: p };
}

/** 0 (everyone said it) … 1 (nobody else did), from points (10–100, doubled on the Final Corner). */
export function rarity(pts: number | null | undefined, finalCorner = false): number {
  if (!pts) return 0;
  const base = finalCorner ? pts / 2 : pts;
  return Math.max(0, Math.min(1, (base - 10) / 90));
}

export type Tier = 'wrong' | 'clean' | 'overtake' | 'drs' | 'photo' | 'outside';
/** How big the car moment is. */
export function tierFor(correct: boolean, r: number): Tier {
  if (!correct) return 'wrong';
  if (r >= 0.92) return 'outside';
  if (r >= 0.75) return 'photo';
  if (r >= 0.5) return 'drs';
  if (r >= 0.25) return 'overtake';
  return 'clean';
}
export const TIER_LABEL: Record<Tier, string> = {
  wrong: 'Into the gravel', clean: 'Clean lap', overtake: 'Overtake', drs: 'DRS pass', photo: 'Photo finish', outside: 'Round the outside',
};

export function shareText(day: string, results: { correct: boolean; points: number | null }[], total: number): string {
  const squares = results.map((r) => (!r.correct ? '⬛' : (r.points ?? 0) >= 140 || (r.points ?? 0) >= 75 ? '🟪' : (r.points ?? 0) >= 40 ? '🟩' : '🟨')).join('');
  return `OUTSIDE LINE · ${day}\n${squares}  ${total} pts\nGRAND PIX`;
}
