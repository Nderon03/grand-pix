/**
 * "You unlocked…": what's new on your card since the last time you looked. Compares a snapshot
 * (level, best Crown Jewel tier, titles earned) with now. Pure; see __tests__/unlocks.test.ts.
 */
import { occasion } from './occasions';
import { ARTS, EFFECTS, HELMETS, LIVERIES, NUMBER_ONE_LEVEL, PATTERNS, TITLES } from './cosmetics';

/** the frame round your card: [level it arrives, name] (drawn by components/TierFrame) */
export const FRAMES: [number, string][] = [[3, 'Bronze'], [5, 'Silver'], [7, 'Gold'], [9, 'Platinum'], [10, 'Diamond']];

export interface Snapshot {
  level: number; eventTier: number; titles: string[];
  /** limited occasions played (lib/occasions); missing on older snapshots */
  occasions?: string[];
}
export interface Unlock { kind: 'livery' | 'helmet' | 'art' | 'pattern' | 'effect' | 'title' | 'number' | 'frame'; key: string; name: string }
export interface UnlockNews {
  /** your level when you last looked */
  from: number;
  levelUp: boolean; eventUp: boolean;
  /** a real occasion you just played, with its limited items */
  occasion?: string;
  items: Unlock[];
}

const between = (x: { unlock: number; event?: number }, a: Snapshot, b: Snapshot) =>
  x.event !== undefined ? x.event > a.eventTier && x.event <= b.eventTier : x.unlock > a.level && x.unlock <= b.level;

export function unlockNews(before: Snapshot, now: Snapshot): UnlockNews | null {
  const items: Unlock[] = [
    ...LIVERIES.filter((x) => between(x, before, now)).map((x) => ({ kind: 'livery' as const, key: x.key, name: `${x.name} livery` })),
    ...HELMETS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'helmet' as const, key: x.key, name: `${x.name} design` })),
    ...ARTS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'art' as const, key: x.key, name: `${x.name} art` })),
    ...FRAMES.filter(([at]) => at > before.level && at <= now.level).map(([at, name]) => ({ kind: 'frame' as const, key: String(at), name: `${name} frame` })),
    ...PATTERNS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'pattern' as const, key: x.key, name: `${x.name} pattern` })),
    ...EFFECTS.filter((x) => between(x, before, now)).map((x) => ({ kind: 'effect' as const, key: x.key, name: `${x.name} effect` })),
    ...(before.level < NUMBER_ONE_LEVEL && now.level >= NUMBER_ONE_LEVEL ? [{ kind: 'number' as const, key: '1', name: 'Race number 1' }] : []),
    ...TITLES.filter((t) => now.titles.includes(t.key) && !before.titles.includes(t.key)).map((t) => ({ kind: 'title' as const, key: t.key, name: `“${t.name}” title` })),
  ];
  // limited items: from occasions you've just played (an old snapshot without any takes note first)
  const fresh = before.occasions ? (now.occasions ?? []).filter((o) => !before.occasions!.includes(o)) : [];
  const ltd = (list: { key: string; name: string; occasion?: string }[], kind: 'livery' | 'pattern' | 'effect', what: string) =>
    list.filter((x) => x.occasion && fresh.includes(x.occasion)).map((x) => ({ kind, key: x.key, name: `${x.name} ${what} (limited)` }));
  items.unshift(...ltd(LIVERIES, 'livery', 'livery'), ...ltd(PATTERNS, 'pattern', 'pattern'), ...ltd(EFFECTS, 'effect', 'effect'));
  const levelUp = now.level > before.level;
  const eventUp = now.eventTier > before.eventTier;
  if (!levelUp && !eventUp && !items.length) return null;
  return { from: before.level, levelUp, eventUp, occasion: occasion(fresh[fresh.length - 1])?.name, items };
}

/** The most eye-catching new thing, to show on your card in the reveal. */
export function showcaseChoice(items: Unlock[]): Record<string, string> {
  const order = ['effect', 'pattern', 'art', 'livery', 'helmet', 'title'] as const;
  const out: Record<string, string> = {};
  for (const k of order) {
    const it = items.find((i) => i.kind === k);
    if (!it) continue;
    const field = { effect: 'card_effect', pattern: 'card_pattern', art: 'card_art', livery: 'livery', helmet: 'helmet', title: 'card_title', number: 'car_number' }[k];
    out[field] = it.key;
  }
  return out;
}
