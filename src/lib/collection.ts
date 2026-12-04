/**
 * Your collection: every set of things you can unlock, and which you have. Pure, so the same list
 * drives the collection screen and its tests.
 */
import { ARTS, EFFECTS, HELMETS, LIVERIES, MATERIALS, NUMBER_ONE_LEVEL, PATTERNS, TITLES, isOpen, titleEarned } from './cosmetics';
import type { Badge } from './badges';

export interface CollectionItem { key: string; name: string; got: boolean; why: string; swatch?: string[]; icon?: string; color?: string }
export interface CollectionGroup { title: string; icon: string; items: CollectionItem[] }

const lvl = (n: number) => `lvl ${n}`;
const opens = (x: { unlock: number; event?: number; occasion?: string }) => (x.occasion ? 'limited' : x.event !== undefined ? 'crown jewel' : lvl(x.unlock));

export function collectionFor(level: number, badges: Badge[], occasions: { key: string; tier: string }[] = [], eventTier = 0): CollectionGroup[] {
  const earned = [...badges, ...occasions];
  return [
    { title: 'Liveries', icon: 'color-palette-outline', items: LIVERIES.map((k) => ({ key: k.key, name: k.name, got: isOpen(k, level, eventTier, earned), why: opens(k), swatch: [k.colors[0], k.colors[1], k.accent] })) },
    { title: 'Designs', icon: 'brush-outline', items: HELMETS.map((d) => ({ key: d.key, name: d.name, got: d.unlock <= level, why: lvl(d.unlock), icon: 'brush-outline' })) },
    { title: 'Card art', icon: 'car-sport-outline', items: ARTS.map((a) => ({ key: a.key, name: a.name, got: a.unlock <= level, why: lvl(a.unlock), icon: 'car-sport-outline' })) },
    { title: 'Finishes', icon: 'diamond-outline', items: MATERIALS.map((x) => ({ key: x.m.key, name: x.m.name, got: x.from <= level, why: lvl(x.from), swatch: [x.m.metal[0], x.m.metal[1], x.m.metal[2]] })) },
    { title: 'Backgrounds', icon: 'image-outline', items: PATTERNS.map((x) => ({ key: x.key, name: x.name, got: isOpen(x, level, eventTier, earned), why: opens(x), icon: 'image-outline' })) },
    { title: 'Effects', icon: 'sparkles-outline', items: EFFECTS.map((x) => ({ key: x.key, name: x.name, got: isOpen(x, level, eventTier, earned), why: opens(x), icon: 'sparkles-outline' })) },
    { title: 'Race numbers', icon: 'medal-outline', items: [{ key: '1', name: 'Number 1', got: level >= NUMBER_ONE_LEVEL, why: lvl(NUMBER_ONE_LEVEL), icon: 'medal-outline' }] },
    { title: 'Titles', icon: 'ribbon-outline', items: TITLES.map((t) => ({ key: t.key, name: t.name, got: titleEarned(t, level, earned, eventTier), why: t.occasion ? 'limited' : t.event !== undefined ? 'crown jewel' : t.level ? lvl(t.level) : `${t.tier ?? ''} badge`.trim(), icon: 'ribbon-outline' })) },
    { title: 'Badges', icon: 'ribbon-outline', items: badges.map((b) => ({ key: b.key, name: b.tier ? `${b.name} · ${b.tier}` : b.name, got: !!b.tier, why: 'not yet', icon: b.icon, color: b.color })) },
  ];
}
