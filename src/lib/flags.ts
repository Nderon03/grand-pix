/**
 * Which country's flag goes with a Grand Prix, and the colours a weekend's banner takes from it.
 * Pure; see __tests__/flags.test.ts. The flags themselves are drawn in components/Flag.tsx.
 */
export type Country =
  | 'australia' | 'austria' | 'azerbaijan' | 'bahrain' | 'belgium' | 'brazil' | 'canada' | 'china' | 'hungary' | 'italy'
  | 'japan' | 'malaysia' | 'mexico' | 'monaco' | 'netherlands' | 'portugal' | 'qatar' | 'saudi' | 'singapore' | 'spain'
  | 'uae' | 'uk' | 'usa';

/** name fragment → country (checked in order; "X Grand Prix in Y" uses Y) */
const BY_NAME: [RegExp, Country][] = [
  [/australia|melbourne/i, 'australia'],
  [/austria/i, 'austria'],
  [/azerbaijan|baku/i, 'azerbaijan'],
  [/bahrain|sakhir/i, 'bahrain'],
  [/belgi|\bspa\b/i, 'belgium'],
  [/brazil|são paulo|sao paulo/i, 'brazil'],
  [/canad|montreal/i, 'canada'],
  [/chin|shanghai/i, 'china'],
  [/hungar/i, 'hungary'],
  [/ital|emilia|imola|monza/i, 'italy'],
  [/japan|suzuka/i, 'japan'],
  [/malaysia|sepang/i, 'malaysia'],
  [/mexic/i, 'mexico'],
  [/monaco/i, 'monaco'],
  [/dutch|netherlands|zandvoort/i, 'netherlands'],
  [/portug/i, 'portugal'],
  [/qatar|lusail/i, 'qatar'],
  [/saudi|jeddah/i, 'saudi'],
  [/singapore/i, 'singapore'],
  [/spanish|spain|barcelona|madrid/i, 'spain'],
  [/abu dhabi|emirates/i, 'uae'],
  [/british|silverstone|great britain/i, 'uk'],
  [/united states|las vegas|miami|austin|usa/i, 'usa'],
];

export function countryOf(weekendName: string): Country | null {
  const host = weekendName.match(/\bin ([A-Z][\w ]+)$/)?.[1]; // "Bahrain Grand Prix in Malaysia" → Malaysia
  for (const name of host ? [host, weekendName] : [weekendName]) {
    const hit = BY_NAME.find(([re]) => re.test(name));
    if (hit) return hit[1];
  }
  return null;
}

/** The banner's colours: [main, second, accent], straight from the flag. */
export const FLAG_COLORS: Record<Country, [string, string, string]> = {
  australia: ['#012169', '#E4002B', '#FFFFFF'],
  austria: ['#ED2939', '#FFFFFF', '#ED2939'],
  azerbaijan: ['#0092BC', '#E4002B', '#00AF66'],
  bahrain: ['#CE1126', '#FFFFFF', '#CE1126'],
  belgium: ['#2D2926', '#FDDA24', '#EF3340'],
  brazil: ['#009C3B', '#FFDF00', '#002776'],
  canada: ['#D80621', '#FFFFFF', '#D80621'],
  china: ['#DE2910', '#FFDE00', '#DE2910'],
  hungary: ['#CE2939', '#FFFFFF', '#477050'],
  italy: ['#009246', '#FFFFFF', '#CE2B37'],
  japan: ['#BC002D', '#FFFFFF', '#BC002D'],
  malaysia: ['#010066', '#CC0001', '#FFCC00'],
  mexico: ['#006847', '#FFFFFF', '#CE1126'],
  monaco: ['#CE1126', '#FFFFFF', '#CE1126'],
  netherlands: ['#AE1C28', '#FFFFFF', '#21468B'],
  portugal: ['#006600', '#FF0000', '#FFCC00'],
  qatar: ['#8A1538', '#FFFFFF', '#8A1538'],
  saudi: ['#006C35', '#FFFFFF', '#006C35'],
  singapore: ['#EF3340', '#FFFFFF', '#EF3340'],
  spain: ['#AA151B', '#F1BF00', '#AA151B'],
  uae: ['#00732F', '#FF0000', '#000000'],
  uk: ['#012169', '#C8102E', '#FFFFFF'],
  usa: ['#3C3B6E', '#B22234', '#FFFFFF'],
};
