/**
 * Driver card customisation: livery, helmet design, race number, a team-radio line and the driver
 * you back. The best ones unlock with your career level — that's the flex.
 *
 * Unlocks are checked when a card is SHOWN, from the owner's level (worked out from settled scores,
 * like badges): pick something you haven't unlocked and everyone simply sees the default. So it
 * can't be faked through the API. Pure; see __tests__/cosmetics.test.ts.
 */
export interface Livery { key: string; name: string; colors: [string, string]; accent: string; unlock: number }
export interface HelmetDesign { key: string; name: string; unlock: number }

/** unlock = the career level (1–10) that opens it */
export const LIVERIES: Livery[] = [
  { key: 'carbon', name: 'Carbon', colors: ['#24252E', '#0B0B0E'], accent: '#C7CBD3', unlock: 1 },
  { key: 'racing_red', name: 'Racing Red', colors: ['#E8412C', '#5E1006'], accent: '#FFFFFF', unlock: 1 },
  { key: 'electric_blue', name: 'Electric Blue', colors: ['#2F6BFF', '#0A1A52'], accent: '#7FE7FF', unlock: 2 },
  { key: 'british_green', name: 'British Green', colors: ['#1F7A4D', '#082518'], accent: '#F5C451', unlock: 3 },
  { key: 'papaya', name: 'Papaya', colors: ['#FF8A3D', '#6E2A04'], accent: '#14151B', unlock: 4 },
  { key: 'midnight', name: 'Midnight', colors: ['#2A2F6B', '#07071A'], accent: '#29C7C7', unlock: 5 },
  { key: 'silver_arrow', name: 'Silver Arrow', colors: ['#D4D8E0', '#3E424D'], accent: '#29C7C7', unlock: 6 },
  { key: 'gold_rush', name: 'Gold Rush', colors: ['#F5C451', '#5C410A'], accent: '#14151B', unlock: 8 },
  { key: 'purple_sector', name: 'Purple Sector', colors: ['#B07CFF', '#2A0E57'], accent: '#FFFFFF', unlock: 9 },
  { key: 'chequered', name: 'Chequered', colors: ['#F2F2F5', '#0B0B0E'], accent: '#E8412C', unlock: 10 },
];

export const HELMETS: HelmetDesign[] = [
  { key: 'stripe', name: 'Stripe', unlock: 1 },
  { key: 'split', name: 'Split', unlock: 1 },
  { key: 'arrow', name: 'Arrow', unlock: 3 },
  { key: 'star', name: 'Star', unlock: 5 },
  { key: 'halo', name: 'Halo', unlock: 7 },
  { key: 'crown', name: 'Crown', unlock: 9 },
  { key: 'chequer', name: 'Chequer', unlock: 10 },
];

/** Race number 1 is for Legends; everyone else picks 2–99. */
export const NUMBER_ONE_LEVEL = 10;
export const TAGLINE_MAX = 40;

export interface CardChoices { livery?: string | null; helmet?: string | null; car_number?: number | null; tagline?: string | null; fav_driver?: string | null }
export interface Look { livery: Livery; helmet: HelmetDesign; number: number | null; tagline: string | null; favDriver: string | null }

/** What everyone actually sees: the owner's choices, with anything they haven't unlocked swapped for the default. */
export function lookFor(choices: CardChoices | null | undefined, level: number): Look {
  const ch = choices ?? {};
  const livery = LIVERIES.find((l) => l.key === ch.livery && l.unlock <= level) ?? LIVERIES[0];
  const helmet = HELMETS.find((h) => h.key === ch.helmet && h.unlock <= level) ?? HELMETS[0];
  const n = ch.car_number;
  const number = n == null || !Number.isInteger(n) || n < 1 || n > 99 || (n === 1 && level < NUMBER_ONE_LEVEL) ? null : n;
  const tagline = ch.tagline?.trim().slice(0, TAGLINE_MAX) || null;
  return { livery, helmet, number, tagline, favDriver: ch.fav_driver || null };
}

/** For the Garage: what's next to unlock, so there's always something to chase. */
export function nextUnlock(level: number): { level: number; items: string[] } | null {
  const items = [
    ...LIVERIES.filter((l) => l.unlock > level).map((l) => ({ at: l.unlock, name: `${l.name} livery` })),
    ...HELMETS.filter((h) => h.unlock > level).map((h) => ({ at: h.unlock, name: `${h.name} helmet` })),
    ...(level < NUMBER_ONE_LEVEL ? [{ at: NUMBER_ONE_LEVEL, name: 'race number 1' }] : []),
  ];
  if (!items.length) return null;
  const at = Math.min(...items.map((i) => i.at));
  return { level: at, items: items.filter((i) => i.at === at).map((i) => i.name) };
}
