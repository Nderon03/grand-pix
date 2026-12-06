/**
 * Driver of the Day from F1's official news feed (formula1.com/en/latest/all.xml). After a race
 * F1 posts a headline like "Hadjar voted Driver of the Day in Abu Dhabi". The robot only takes it
 * when it's clear: a headline from after lights out that says someone WON the vote and names
 * exactly one driver from the race. Anything less and the question goes to the admin as before.
 */
export const F1_NEWS = 'https://www.formula1.com/en/latest/all.xml';

export interface NewsItem { title: string; description: string; at: string | null }

const unwrap = (s: string) => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&amp;/g, '&').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

export function parseFeed(xml: string): NewsItem[] {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((m) => {
    const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(m[1])?.[1];
    const desc = /<description\b[^>]*>([\s\S]*?)<\/description>/i.exec(m[1])?.[1];
    const date = /<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i.exec(m[1])?.[1];
    const at = date ? Date.parse(unwrap(date)) : NaN;
    return { title: title ? unwrap(title) : '', description: desc ? unwrap(desc) : '', at: Number.isFinite(at) ? new Date(at).toISOString() : null };
  }).filter((i) => i.title);
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const DOTD = /driver of the day/i;
// says someone got it...
const WON = /\b(voted|named|wins?|won|takes?|took|claims?|claimed|clinch(es|ed)?|is your|crowned|awarded|scoops?|scooped|earns?|earned|bags?|bagged|picks? up)\b/i;
// ...and not that they didn't
const NOT = /\b(miss(es|ed)?|not|loses?|lost|denied|snub(bed)?|robbed|why|how|who)\b|\?/i;

/**
 * The Driver of the Day, if F1's headlines make it unambiguous: every winning headline about this
 * race names the same single driver from the entry list. Otherwise null. "About this race": dated
 * from lights out to 36 hours after, or (F1's feed often has no dates) naming the race's place.
 */
export function driverOfTheDay(items: NewsItem[], entries: { id: string; name: string }[], raceStart: string, raceName: string): { driverId: string; headline: string } | null {
  const from = Date.parse(raceStart);
  const place = norm(raceName.replace(/grand prix|\bgp\b|\b\d{4}\b/gi, '')).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const surnames = entries.map((e) => ({ id: e.id, last: norm(e.name.trim().split(/\s+/).pop() ?? '') })).filter((e) => e.last.length > 1);
  const found = new Map<string, string>();
  for (const item of items) {
    if (item.at) {
      const t = Date.parse(item.at);
      if (t < from || t > from + 36 * 3_600_000) continue;
    } else if (!place || !norm(`${item.title} ${item.description}`).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').includes(place)) continue;
    if (!DOTD.test(item.title) || !WON.test(item.title) || NOT.test(item.title)) continue;
    const title = norm(item.title);
    const named = surnames.filter((s) => new RegExp(`(^|[^a-z])${s.last.replace(/[^a-z]/g, '.')}($|[^a-z])`).test(title));
    if (named.length !== 1) continue;
    found.set(named[0].id, item.title);
  }
  if (found.size !== 1) return null;
  const [[driverId, headline]] = [...found];
  return { driverId, headline };
}
