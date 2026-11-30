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
