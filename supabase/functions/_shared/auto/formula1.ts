/**
 * formula1.com's results pages (the official F1 site) → the game's shapes. Pure functions over
 * the page HTML; the fetching lives in ../io.ts.
 *
 * Pages used, all under /en/results/{year}/races/{id}/{slug}/:
 *   qualifying, sprint-qualifying       classification with Q1/Q2/Q3 (SQ1/SQ2/SQ3) times
 *   race-result, sprint-results          classification with laps and "Time / Retired"
 *   starting-grid, sprint-grid           the grid
 *   fastest-laps                         each driver's best lap in the race
 * The season page (/en/results/{year}/races) links every round in calendar order.
 *
 * It has no race control or tyre data: those questions are left to OpenF1 (see sourceCovers).
 * Anything unexpected (an unknown car number, positions out of order) → no classification.
 */
import type { ClassifiedRow, SessionData, Status } from '../game/rules.ts';
import type { Section } from '../game/types.ts';
import { timeMs } from './jolpica.ts';

export const F1_RESULTS = 'https://www.formula1.com/en/results';
export const F1_PAGE: Record<Section, string> = {
  sprint_qualifying: 'sprint-qualifying', sprint: 'sprint-results', qualifying: 'qualifying', race: 'race-result',
};
export const F1_GRID: Partial<Record<Section, string>> = { race: 'starting-grid', sprint: 'sprint-grid' };
export const F1_FASTEST = 'fastest-laps';

export const seasonUrl = (year: number) => `${F1_RESULTS}/${year}/races`;
export const pageUrl = (year: number, link: string, page: string) => `${F1_RESULTS}/${year}/races/${link}/${page}`;

/** Every round's "{id}/{slug}" on the season page, in the order the page lists them (the calendar). */
export function raceLinks(html: string, year: number): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(new RegExp(`/en/results/${year}/races/(\\d+/[a-z0-9-]+)/`, 'g'))) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** The round's link, only when the page lists exactly as many rounds as our calendar (otherwise we can't be sure which is which). */
export function linkFor(links: string[], round: number, rounds: number): string | null {
  return links.length === rounds && round >= 1 && round <= rounds ? links[round - 1] : null;
}

const ENT: Record<string, string> = { amp: '&', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'", lt: '<', gt: '>' };
const text = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (m, e: string) => ENT[e.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();

export interface Table { head: string[]; rows: string[][] }

/** The first table on the page; null if it has no result rows ("No results available"). */
export function readTable(html: string | null | undefined): Table | null {
  const t = html ? /<table[\s\S]*?<\/table>/i.exec(html)?.[0] : undefined;
  if (!t) return null;
  const head = [...t.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map((m) => text(m[1]));
  const body = /<tbody[\s\S]*?<\/tbody>/i.exec(t)?.[0] ?? '';
  const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map((r) => [...r[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => text(m[1])))
    .filter((r) => r.length === head.length);
  return head.length && rows.length ? { head, rows } : null;
}

const col = (t: Table, re: RegExp) => t.head.findIndex((h) => re.test(h));

/** The drivers on a results page, shaped like OpenF1's driver list (so driverMap can match them). */
export function f1Drivers(t: Table): { driver_number: number; full_name: string }[] {
  const iNo = col(t, /^no\.?$/i);
  const iName = col(t, /^driver$/i);
  if (iNo < 0 || iName < 0) return [];
  return t.rows.map((r) => ({ driver_number: Number(r[iNo]), full_name: r[iName].replace(/\s+[A-Z]{3}$/, '') }));
}

/**
 * One session from its pages. `grid` and `fastest` are optional (the grid is published a while
 * before the race); without them those questions are left to the other sources.
 */
export function formula1Session(kind: Section, pages: { results: string | null; grid?: string | null; fastest?: string | null }, drivers: Map<number, string>): SessionData {
  const t = readTable(pages.results);
  if (!t) return { classification: null };
  const iPos = col(t, /^pos\.?$/i);
  const iNo = col(t, /^no\.?$/i);
  if (iPos < 0 || iNo < 0) return { classification: null };
  const race = kind === 'race' || kind === 'sprint';

  const grid = race ? readTable(pages.grid) : null;
  const gridPos = new Map<number, number>();
  if (grid) {
    const gp = col(grid, /^pos\.?$/i);
    const gn = col(grid, /^no\.?$/i);
    // a car listed without a number position (pit lane) starts from the pit lane: grid 0
    for (const r of grid.rows) gridPos.set(Number(r[gn]), /^\d+$/.test(r[gp]) ? Number(r[gp]) : 0);
  }
  const fl = kind === 'race' ? readTable(pages.fastest) : null;
  const best = new Map<number, { ms: number | null; at: string | null }>();
  if (fl) {
    const fn = col(fl, /^no\.?$/i);
    const ft = col(fl, /^time$/i);
    const fd = col(fl, /time of day/i);
    for (const r of fl.rows) {
      const tod = fd >= 0 && /^\d{1,2}:\d{2}:\d{2}$/.test(r[fd]) ? r[fd].padStart(8, '0') : null;
      // the local time of day: only ever compared with others from this page (F1's equal-lap tie rule)
      best.set(Number(r[fn]), { ms: timeMs(r[ft]), at: tod ? `1970-01-01T${tod}Z` : null });
    }
  }

  const iLaps = col(t, /^laps$/i);
  const iTime = col(t, /retired/i);
  const [iQ1, iQ2, iQ3] = [/^s?q1$/i, /^s?q2$/i, /^s?q3$/i].map((re) => col(t, re));
  const rows: ClassifiedRow[] = [];
  for (const [i, r] of t.rows.entries()) {
    const num = Number(r[iNo]);
    const id = drivers.get(num);
    if (!id) return { classification: null }; // a car we can't identify: let the other sources decide
    const pos = r[iPos].toUpperCase();
    if (/^\d+$/.test(pos) && Number(pos) !== i + 1) return { classification: null }; // not in order: don't guess
    const dsq = pos === 'DQ' || pos === 'DSQ' || pos === 'EX';
    let status: Status = dsq ? 'dsq' : 'finished';
    const row: ClassifiedRow = { driverId: id, position: i + 1, status };
    if (race) {
      const tr = (r[iTime] ?? '').toUpperCase();
      status = dsq || tr === 'DSQ' || tr === 'DQ' ? 'dsq' : tr === 'DNS' || pos === 'DNS' ? 'dns' : tr === 'DNF' || pos === 'NC' || pos === 'DNF' ? 'dnf' : 'finished';
      row.status = status;
      row.grid = grid ? gridPos.get(num) ?? 0 : null;
      const laps = Number(r[iLaps]);
      if (status === 'dnf') row.retiredLap = (Number.isFinite(laps) ? laps : 0) + 1;
      if (status === 'dns') row.retiredLap = 0;
      if (fl) { row.bestLapMs = best.get(num)?.ms ?? null; row.bestLapAt = best.get(num)?.at ?? null; }
    } else {
      [row.q1Ms, row.q2Ms, row.q3Ms] = [iQ1, iQ2, iQ3].map((k) => (k >= 0 ? timeMs(r[k]) : null));
      const q1 = (iQ1 >= 0 ? r[iQ1] : '').toUpperCase();
      if (!dsq && q1 === 'DNS') row.status = 'dns';
    }
    rows.push(row);
  }
  // no race control or tyre data here: those questions are OpenF1's
  return { classification: rows, raceControl: race ? null : undefined, stints: race ? null : undefined };
}
