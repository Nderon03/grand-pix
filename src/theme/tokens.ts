/**
 * GRAND PIX design tokens. A night-race timing screen: carbon black, racing red, and the timing
 * colours fans already know — purple for the best (your Push Lap, a Send It), green for a
 * personal best (confirmed, correct), yellow for caution. Contrast checked for body text ≥ 4.5:1.
 */
export const c = {
  bg: '#0D0E12',
  surface: '#16171D',
  surfaceAlt: '#1E1F27',
  raised: '#262732',
  border: 'rgba(240,241,245,0.08)',
  borderStrong: 'rgba(240,241,245,0.16)',

  text: '#F0F1F5',
  muted: '#A4A6B0',
  faint: '#74768A',

  primary: '#E8412C', // racing red
  primaryPressed: '#C93422',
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
};

/** One colour per section, as a stripe on cards. */
export const sectionColor: Record<string, string> = {
  sprint_qualifying: '#4DA3FF',
  sprint: '#29C7C7',
  qualifying: '#F5C451',
  race: '#E8412C',
};

export const font = {
  display: 'BarlowCondensed_700Bold',
  displayHeavy: 'BarlowCondensed_800ExtraBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
};

export const space = (n: number) => n * 4;
export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 };
