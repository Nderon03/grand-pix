/**
 * Driver card customisation: livery, helmet design, race number, a team-radio line and the driver
 * you back. The best ones unlock with your career level — that's the flex.
 *
 * Unlocks are checked when a card is SHOWN, from the owner's level (worked out from settled scores,
 * like badges): pick something you haven't unlocked and everyone simply sees the default. So it
 * can't be faked through the API. Pure; see __tests__/cosmetics.test.ts.
 */
import { OCCASIONS, occasion } from './occasions';

export interface Livery {
  key: string; name: string; colors: [string, string]; accent: string; unlock: number;
  /** an animated livery: the colourways it slowly shifts through on your helmet, car and card */
  cycle?: [string, string][];
  /** limited: only for those who played this occasion (lib/occasions) */
  occasion?: string;
}
export interface HelmetDesign { key: string; name: string; unlock: number }

/** unlock = the career level (1–10) that opens it */
export const LIVERIES: Livery[] = [
  { key: 'carbon', name: 'Carbon', colors: ['#24252E', '#0B0B0E'], accent: '#C7CBD3', unlock: 1 },
  { key: 'racing_red', name: 'Racing Red', colors: ['#E8412C', '#5E1006'], accent: '#FFFFFF', unlock: 1 },
  { key: 'electric_blue', name: 'Electric Blue', colors: ['#2F6BFF', '#0A1A52'], accent: '#7FE7FF', unlock: 2 },
  { key: 'british_green', name: 'British Green', colors: ['#1F7A4D', '#082518'], accent: '#F5C451', unlock: 3 },
  { key: 'papaya', name: 'Papaya', colors: ['#FF8A3D', '#6E2A04'], accent: '#14151B', unlock: 4 },
  { key: 'heat_haze', name: 'Heat Haze', colors: ['#FF5A1F', '#4A0A06'], accent: '#FFFFFF', unlock: 4, cycle: [['#FF5A1F', '#4A0A06'], ['#E11D48', '#3A0617'], ['#F59E0B', '#5A2A00']] },
  { key: 'midnight', name: 'Midnight', colors: ['#2A2F6B', '#07071A'], accent: '#29C7C7', unlock: 5 },
  { key: 'silver_arrow', name: 'Silver Arrow', colors: ['#D4D8E0', '#3E424D'], accent: '#29C7C7', unlock: 6 },
  { key: 'night_race', name: 'Night Race', colors: ['#2563EB', '#070B2A'], accent: '#7FE7FF', unlock: 7, cycle: [['#2563EB', '#070B2A'], ['#9333EA', '#14062E'], ['#0891B2', '#04202A'], ['#DB2777', '#2A0618']] },
  { key: 'gold_rush', name: 'Gold Rush', colors: ['#F5C451', '#5C410A'], accent: '#14151B', unlock: 8 },
  { key: 'purple_sector', name: 'Purple Sector', colors: ['#B07CFF', '#2A0E57'], accent: '#FFFFFF', unlock: 9 },
  { key: 'chequered', name: 'Chequered', colors: ['#F2F2F5', '#0B0B0E'], accent: '#E8412C', unlock: 10 },
  { key: 'monaco', name: 'Monaco', colors: ['#E10600', '#4A0204'], accent: '#FFFFFF', unlock: 1, occasion: 'occ_monaco', cycle: [['#E10600', '#4A0204'], ['#F2F2F5', '#7A0A10'], ['#0E7490', '#04202A'], ['#F5C451', '#4A0A06']] },
  { key: 'holo', name: 'Holo', colors: ['#7C3AED', '#1E1B4B'], accent: '#FFFFFF', unlock: 10, cycle: [['#7C3AED', '#1E1B4B'], ['#DB2777', '#3B0764'], ['#0891B2', '#172554'], ['#059669', '#2E1065'], ['#D97706', '#4C0519']] },
];

/** Your DESIGN: painted on whichever art you show (helmet, car or roundel). Stored as `helmet`. */
export const HELMETS: HelmetDesign[] = [
  { key: 'stripe', name: 'Stripe', unlock: 1 },
  { key: 'split', name: 'Split', unlock: 1 },
  { key: 'arrow', name: 'Arrow', unlock: 3 },
  { key: 'flames', name: 'Flames', unlock: 4 },
  { key: 'star', name: 'Star', unlock: 5 },
  { key: 'bolt', name: 'Lightning', unlock: 6 },
  { key: 'halo', name: 'Halo', unlock: 7 },
  { key: 'tiger', name: 'Tiger', unlock: 8 },
  { key: 'crown', name: 'Crown', unlock: 9 },
  { key: 'chequer', name: 'Chequer', unlock: 10 },
];

/** What sits in the middle of the card. */
export interface CardArt { key: 'helmet' | 'car' | 'roundel'; name: string; unlock: number }
export const ARTS: CardArt[] = [
  { key: 'helmet', name: 'Helmet', unlock: 1 },
  { key: 'roundel', name: 'Race number', unlock: 3 },
  { key: 'car', name: 'Car', unlock: 5 },
];

/** The card's background design, drawn over the livery. */
/** `event` = the Crown Jewel tier that earns it (instead of a level). */
export interface Pattern { key: string; name: string; unlock: number; event?: number; occasion?: string }
export const PATTERNS: Pattern[] = [
  { key: 'stripes', name: 'Racing stripes', unlock: 1 },
  { key: 'carbon', name: 'Carbon weave', unlock: 1 },
  { key: 'speed', name: 'Speed lines', unlock: 2 },
  { key: 'kerb', name: 'Kerbs', unlock: 3 },
  { key: 'hex', name: 'Honeycomb', unlock: 4 },
  { key: 'circuit', name: 'Circuit', unlock: 6 },
  { key: 'grid', name: 'Starting grid', unlock: 7 },
  { key: 'flag', name: 'Chequered flag', unlock: 8 },
  { key: 'crown', name: 'Crown Jewel', unlock: 1, event: 1 },
  { key: 'finale', name: 'Twilight finale', unlock: 1, occasion: 'occ_finale' },
];

/** Something moving on the card. */
export interface Effect { key: string; name: string; unlock: number; event?: number; occasion?: string }
export const EFFECTS: Effect[] = [
  { key: 'none', name: 'None', unlock: 1 },
  { key: 'shimmer', name: 'Shine', unlock: 2 },
  { key: 'streaks', name: 'Slipstream', unlock: 4 },
  { key: 'rain', name: 'Wet race', unlock: 6 },
  { key: 'glow', name: 'Purple sector', unlock: 7 },
  { key: 'sparks', name: 'Titanium sparks', unlock: 9 },
  { key: 'holo', name: 'Holographic', unlock: 10 },
  { key: 'fireworks', name: 'Fireworks', unlock: 1, event: 2 },
  { key: 'champagne', name: 'Champagne', unlock: 1, event: 4 },
];

/** A title under your name: earned with a badge tier (or a level), checked whenever the card is shown. */
export type TierName = 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';
export interface Title { key: string; name: string; badge?: string; tier?: TierName; level?: number; event?: number; occasion?: string }
export const TITLES: Title[] = [
  { key: 'send_it_merchant', name: 'Send It Merchant', badge: 'send_it', tier: 'Bronze' },
  { key: 'podium_prophet', name: 'Podium Prophet', badge: 'podium', tier: 'Bronze' },
  { key: 'late_braker', name: 'Late Braker', badge: 'push', tier: 'Silver' },
  { key: 'flawless', name: 'Flawless', badge: 'perfect', tier: 'Silver' },
  { key: 'ever_present', name: 'Ever-Present', badge: 'regular', tier: 'Gold' },
  { key: 'oracle', name: 'The Oracle', badge: 'podium', tier: 'Gold' },
  { key: 'kamikaze', name: 'Full Send', badge: 'send_it', tier: 'Hall of Fame' },
  { key: 'legend', name: 'Living Legend', level: 10 },
  { key: 'big_occasion', name: 'Big Occasion Driver', event: 3 },
  { key: 'crown_winner', name: 'Crown Jewel Winner', event: 4 },
  { key: 'monte_carlo', name: 'Monte Carlo', occasion: 'occ_monaco' },
  { key: 'season_closer', name: 'Season Closer', occasion: 'occ_finale' },
];
const TIER_RANK: Record<TierName, number> = { Bronze: 1, Silver: 2, Gold: 3, 'Hall of Fame': 4 };

/** Has this title been earned, given someone's level and badges? */
export function titleEarned(t: Title, level: number, badges: { key: string; tier: string | null }[], eventTier = 0): boolean {
  if (t.occasion) return badges.some((b) => b.key === t.occasion);
  if (t.event !== undefined) return eventTier >= t.event;
  if (t.level !== undefined) return level >= t.level;
  const b = badges.find((x) => x.key === t.badge);
  return !!b?.tier && TIER_RANK[b.tier as TierName] >= TIER_RANK[t.tier!];
}

/** Race number 1 is for Legends; everyone else picks 2–99. */
export const NUMBER_ONE_LEVEL = 10;
export const TAGLINE_MAX = 40;

export interface CardChoices {
  livery?: string | null; helmet?: string | null; car_number?: number | null; tagline?: string | null; fav_driver?: string | null;
  card_art?: string | null; card_pattern?: string | null; card_effect?: string | null; card_title?: string | null;
}
export interface Look {
  livery: Livery; helmet: HelmetDesign; number: number | null; tagline: string | null; favDriver: string | null;
  art: CardArt; pattern: Pattern; effect: Effect; title: Title | null;
  /** best Crown Jewel tier (0–4): the Crown Jewel pattern's lights get better with it */
  eventTier: number;
  /** the owner's level (1–10): the metal and finish of everything on the card get better with it */
  level: number;
}

/**
 * The finish your art gets from your level: metal for rims, bands, wheels and plates, the visor's
 * tint, and gems and sparkle at the top. Nobody picks it — it's earned, so it shows how far you've come.
 */
export interface Material { key: string; name: string; metal: [string, string, string]; visor: [string, string, string]; gems: number; sparkle: boolean }
export const MATERIALS: { from: number; m: Material }[] = [
  { from: 1, m: { key: 'brass', name: 'Brass', metal: ['#E8C98E', '#B08A4E', '#5A421E'], visor: ['#3A4150', '#0B0D12', '#1C2230'], gems: 0, sparkle: false } },
  { from: 3, m: { key: 'bronze', name: 'Bronze', metal: ['#F6C9A0', '#D2925A', '#6E3F17'], visor: ['#4A3A30', '#120C0A', '#2C2018'], gems: 0, sparkle: false } },
  { from: 5, m: { key: 'silver', name: 'Silver', metal: ['#FFFFFF', '#C7CBD3', '#5F6470'], visor: ['#DDE6F2', '#5A6578', '#1A2030'], gems: 0, sparkle: false } },
  { from: 7, m: { key: 'gold', name: 'Gold', metal: ['#FFF1B8', '#F2C14E', '#7A5208'], visor: ['#FFE08A', '#B8860B', '#3A2A05'], gems: 2, sparkle: false } },
  { from: 9, m: { key: 'jewelled', name: 'Jewelled gold', metal: ['#FFF6D8', '#F5C451', '#8A5E0C'], visor: ['#C9A2FF', '#5B2FB0', '#160A33'], gems: 4, sparkle: true } },
  { from: 10, m: { key: 'diamond', name: 'Diamond', metal: ['#FFFFFF', '#DCE9F7', '#7F95B5'], visor: ['#9FF0FF', '#6A5BFF', '#FF5FB8'], gems: 6, sparkle: true } },
];
export function materialFor(level: number): Material {
  let m = MATERIALS[0].m;
  for (const x of MATERIALS) if (level >= x.from) m = x.m;
  return m;
}

/** Level items open with your level; Crown Jewel items with your best Crown Jewel finish. */
/** Limited items only with their occasion (passed in alongside badges, see lib/occasions). */
type Earned = { key: string; tier: string | null }[];
export const isOpen = (x: { unlock: number; event?: number; occasion?: string }, level: number, eventTier: number, earned: Earned = []) =>
  x.occasion ? earned.some((b) => b.key === x.occasion) : x.event !== undefined ? eventTier >= x.event : x.unlock <= level;
/** what opens it, for the lock label */
export const opensWith = (x: { unlock: number; event?: number; occasion?: string }) =>
  x.occasion ? occasion(x.occasion)?.how ?? 'a special weekend' : x.event !== undefined ? EVENT_WHY[x.event] : `level ${x.unlock}`;

/** What everyone actually sees: the owner's choices, with anything they haven't unlocked swapped for the default. */
export function lookFor(choices: CardChoices | null | undefined, level: number, badges: { key: string; tier: string | null }[] = [], eventTier = 0): Look {
  const ch = choices ?? {};
  const livery = LIVERIES.find((l) => l.key === ch.livery && isOpen(l, level, eventTier, badges)) ?? LIVERIES[0];
  const helmet = HELMETS.find((h) => h.key === ch.helmet && h.unlock <= level) ?? HELMETS[0];
  const n = ch.car_number;
  const number = n == null || !Number.isInteger(n) || n < 1 || n > 99 || (n === 1 && level < NUMBER_ONE_LEVEL) ? null : n;
  const tagline = ch.tagline?.trim().slice(0, TAGLINE_MAX) || null;
  const art = ARTS.find((x) => x.key === ch.card_art && x.unlock <= level) ?? ARTS[0];
  const pattern = PATTERNS.find((x) => x.key === ch.card_pattern && isOpen(x, level, eventTier, badges)) ?? PATTERNS[0];
  const effect = EFFECTS.find((x) => x.key === ch.card_effect && isOpen(x, level, eventTier, badges)) ?? EFFECTS[0];
  const title = TITLES.find((x) => x.key === ch.card_title && titleEarned(x, level, badges, eventTier)) ?? null;
  return { livery, helmet, number, tagline, favDriver: ch.fav_driver || null, art, pattern, effect, title, eventTier, level: Math.min(10, Math.max(1, level)) };
}

/** For the Garage: what's next to unlock, so there's always something to chase. */
export function nextUnlock(level: number): { level: number; items: string[] } | null {
  const items = [
    ...LIVERIES.filter((l) => l.unlock > level).map((l) => ({ at: l.unlock, name: `${l.name} livery` })),
    ...HELMETS.filter((h) => h.unlock > level).map((h) => ({ at: h.unlock, name: `${h.name} design` })),
    ...ARTS.filter((x) => x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} art` })),
    ...PATTERNS.filter((x) => x.event === undefined && x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} pattern` })),
    ...EFFECTS.filter((x) => x.event === undefined && x.unlock > level).map((x) => ({ at: x.unlock, name: `${x.name} effect` })),
    ...(level < NUMBER_ONE_LEVEL ? [{ at: NUMBER_ONE_LEVEL, name: 'race number 1' }] : []),
  ];
  if (!items.length) return null;
  const at = Math.min(...items.map((i) => i.at));
  return { level: at, items: items.filter((i) => i.at === at).map((i) => i.name) };
}

// ── Try it on: preview anything, save only what you've unlocked ────────────────────────────
const EVERY_BADGE = [...new Set([...TITLES.map((t) => t.badge), ...OCCASIONS.map((o) => o.key)].filter(Boolean))].map((key) => ({ key: key!, tier: 'Hall of Fame' }));

/** The card exactly as chosen, as if everything were unlocked (for the editor's preview). */
export function tryOnLook(choices: CardChoices): Look {
  return lookFor(choices, 99, EVERY_BADGE, 4);
}

/** Which of these choices aren't unlocked yet, and what opens each one. */
export function lockedChoices(choices: CardChoices, level: number, badges: { key: string; tier: string | null }[], eventTier = 0): { field: keyof CardChoices; name: string; why: string }[] {
  const out: { field: keyof CardChoices; name: string; why: string }[] = [];
  const lvl = <T extends { key: string; name: string; unlock: number; event?: number; occasion?: string }>(field: keyof CardChoices, list: T[], kind: string) => {
    const x = list.find((i) => i.key === choices[field]);
    if (x && !isOpen(x, level, eventTier, badges)) out.push({ field, name: `${x.name} ${kind}`, why: opensWith(x) });
  };
  lvl('livery', LIVERIES, 'livery');
  lvl('helmet', HELMETS, 'design');
  lvl('card_art', ARTS, 'art');
  lvl('card_pattern', PATTERNS, 'pattern');
  lvl('card_effect', EFFECTS, 'effect');
  if (choices.car_number === 1 && level < NUMBER_ONE_LEVEL) out.push({ field: 'car_number', name: 'Race number 1', why: `level ${NUMBER_ONE_LEVEL}` });
  const t = TITLES.find((x) => x.key === choices.card_title);
  if (t && !titleEarned(t, level, badges, eventTier)) out.push({ field: 'card_title', name: `“${t.name}” title`, why: t.occasion ? occasion(t.occasion)?.how ?? '' : t.event !== undefined ? EVENT_WHY[t.event] : t.level ? `level ${t.level}` : `${t.tier} ${t.badge?.replace(/_/g, ' ')} badge` });
  return out;
}

/** Your choices with anything still locked put back to what you had saved. */
export function keepUnlocked(choices: CardChoices, saved: CardChoices, level: number, badges: { key: string; tier: string | null }[], eventTier = 0): CardChoices {
  const out = { ...choices };
  for (const l of lockedChoices(choices, level, badges, eventTier)) (out as Record<string, unknown>)[l.field] = saved[l.field] ?? null;
  return out;
}

/** What earns each Crown Jewel tier, for the "unlocks at …" lines. */
export const EVENT_WHY = ['', 'playing a Crown Jewel weekend', 'finishing in the top half at a Crown Jewel', 'finishing top 3 at a Crown Jewel', 'winning a Crown Jewel'];

