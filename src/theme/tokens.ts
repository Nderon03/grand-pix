/**
 * GRAND PIX design tokens. A night-race timing screen: carbon black, racing red, and the timing
 * colours fans already know — purple for the best (your Push Lap, a Send It), green for a
 * personal best (confirmed, correct), yellow for caution. Contrast checked for body text ≥ 4.5:1.
 */
const DARK = {
  bg: '#0D0E12',
  surface: '#16171D',
  surfaceAlt: '#1E1F27',
  raised: '#262732',
  border: 'rgba(240,241,245,0.08)',
  borderStrong: 'rgba(240,241,245,0.16)',

  text: '#F0F1F5',
  muted: '#A4A6B0',
  faint: '#838599',

  primary: '#EE5340', // racing red, as text on the dark background (5:1)
  /** racing red behind white text (4.6:1) */
  fill: '#D93A26',
  primaryPressed: '#B8301F',
  primarySoft: 'rgba(232,65,44,0.14)',
  onPrimary: '#FFFFFF',

  push: '#B07CFF', // purple sector: your Push Lap, a Send It
  pushSoft: 'rgba(176,124,255,0.15)',
  onPush: '#120B1F',

  gold: '#F5C451', // P1, champions
  goldSoft: 'rgba(245,196,81,0.14)',
  onGold: '#14151B',

  good: '#3DDC84', // green: confirmed, correct, lights out
  goodSoft: 'rgba(61,220,132,0.14)',
  bad: '#FF6B61',
  badSoft: 'rgba(255,107,97,0.12)',
  caution: '#FFD43B',

  silver: '#C7CBD3',
  bronze: '#D2925A',

  light: '#FF2D2D', // a start light, on
  lightOff: '#2A1416',
  lightGreen: '#2BFF88',
  tabBar: '#07080B',
  panel: '#07080B', // the timing screen
};

/** Daylight: the same colours, deep enough to read on white. Contrast checked for body text ≥ 4.5:1. */
const LIGHT: typeof DARK = {
  bg: '#F3F4F7',
  surface: '#FFFFFF',
  surfaceAlt: '#ECEDF2',
  raised: '#E2E4EB',
  border: 'rgba(13,14,18,0.10)',
  borderStrong: 'rgba(13,14,18,0.20)',

  text: '#0D0E12',
  muted: '#4E5060',
  faint: '#626476',

  primary: '#C62A17',
  fill: '#C62A17',
  primaryPressed: '#A82312',
  primarySoft: 'rgba(198,42,23,0.10)',
  onPrimary: '#FFFFFF',

  push: '#6B3FC4',
  pushSoft: 'rgba(107,63,196,0.11)',
  onPush: '#FFFFFF',

  gold: '#8A6200',
  goldSoft: 'rgba(138,98,0,0.12)',
  onGold: '#FFFFFF',

  good: '#0B7A3E',
  goodSoft: 'rgba(11,122,62,0.11)',
  bad: '#C62828',
  badSoft: 'rgba(198,40,40,0.10)',
  caution: '#8A6200',

  silver: '#5E6B80',
  bronze: '#9A5B26',

  light: '#E01E1E',
  lightOff: '#E6D5D6',
  lightGreen: '#0B7A3E',
  tabBar: '#FFFFFF',
  panel: '#FFFFFF',
};

/** The live palette. Swapped in place by applyScheme, so `c.text` is always the current one. */
export const c = { ...DARK };

/** One colour per section, as a stripe on cards. */
const SECTION_DARK: Record<string, string> = {
  sprint_qualifying: '#4DA3FF',
  sprint: '#29C7C7',
  qualifying: '#F5C451',
  race: '#E8412C',
};
const SECTION_LIGHT: Record<string, string> = { sprint_qualifying: '#1F5FB8', sprint: '#0B7676', qualifying: '#8A6200', race: '#C62A17' };
export const sectionColor: Record<string, string> = { ...SECTION_DARK };

export const font = {
  // broadcast-graphics type: Titillium for words, a monospace for every number that's a time
  display: 'TitilliumWeb_700Bold_Italic',
  displayHeavy: 'TitilliumWeb_900Black',
  body: 'TitilliumWeb_400Regular',
  bodyMedium: 'TitilliumWeb_600SemiBold',
  bodySemi: 'TitilliumWeb_700Bold',
  mono: 'JetBrainsMono_700Bold',
  monoRegular: 'JetBrainsMono_500Medium',
};

export const space = (n: number) => n * 4;
// sharp, like a timing screen — nothing bubbly
export const radius = { sm: 3, md: 5, lg: 7, xl: 10, pill: 999 };

/** A stable, distinct colour per team id (generated — never a real livery). */
export function teamColor(teamId: string | undefined): string {
  if (!teamId) return '#74768A';
  const palette = ['#E8412C', '#4DA3FF', '#F5C451', '#3DDC84', '#B07CFF', '#FF8A3D', '#29C7C7', '#FF5FA2', '#C7CBD3', '#8BD43F', '#6C7BFF'];
  let h = 0;
  for (const ch of teamId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

/** "Max Arden" → "ARD": the three-letter code a timing screen shows. */
export function driverCode(name: string): string {
  const last = name.trim().split(/\s+/).pop() ?? name;
  return last.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '???';
}

// ── light and dark ────────────────────────────────────────────────────────────────────────
export type Scheme = 'dark' | 'light';
export type AppearancePref = 'system' | Scheme;
export const APPEARANCE_KEY = 'appearance';
export let scheme: Scheme = 'dark';
let version = 0;
export const schemeVersion = () => version;

/** Switch every colour to `s`. Screens re-read them when the app remounts (see ThemeRoot). */
export function applyScheme(s: Scheme): boolean {
  if (s === scheme) return false;
  scheme = s;
  Object.assign(c, s === 'light' ? LIGHT : DARK);
  Object.assign(sectionColor, s === 'light' ? SECTION_LIGHT : SECTION_DARK);
  version++;
  return true;
}

/** A stylesheet that is rebuilt when the scheme changes: `const st = themed(() => StyleSheet.create({...}))`. */
export function themed<T extends object>(make: () => T): T {
  let cache: T | null = null;
  let at = -1;
  return new Proxy({} as T, {
    get: (_t, k) => {
      if (at !== version || !cache) { cache = make(); at = version; }
      return (cache as Record<string | symbol, unknown>)[k];
    },
  });
}

/** What to use for a preference ('system' follows the phone). */
export const resolveScheme = (pref: AppearancePref | null | undefined, system: string | null | undefined): Scheme =>
  pref === 'light' || pref === 'dark' ? pref : pref === 'system' && system === 'light' ? 'light' : 'dark';

// on the web the choice is in localStorage, so the very first paint is already in the right colours
try {
  const g = globalThis as { localStorage?: Storage; matchMedia?: (q: string) => { matches: boolean } };
  const pref = g.localStorage?.getItem(APPEARANCE_KEY) as AppearancePref | null | undefined;
  applyScheme(resolveScheme(pref, g.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
} catch { /* dark it is */ }

// Panels drawn with see-through whites and blacks. In daylight they turn into see-through ink and
// frosted white. Call them while rendering.
/** text: white in the dark, ink in daylight (a touch stronger, to stay readable) */
export const fg = (a = 1) => (scheme === 'light' ? `rgba(13,14,18,${Math.min(1, +(a + 0.2).toFixed(2))})` : a >= 1 ? '#FFFFFF' : `rgba(255,255,255,${a})`);
/** a faint fill or border */
export const wash = (a: number) => (scheme === 'light' ? `rgba(13,14,18,${+(a * 0.7).toFixed(3)})` : `rgba(255,255,255,${a})`);
/** a dark glass panel; frosted white in daylight */
export const shade = (a: number) => (scheme === 'light' ? `rgba(255,255,255,${Math.min(0.92, +(a * 2.6).toFixed(2))})` : `rgba(0,0,0,${a})`);
