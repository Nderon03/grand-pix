/**
 * Checks every OUTSIDE LINE question against the Jolpica history database (the second source)
 * and prints any disagreement. The Autopilot does the same every day on the server.
 *
 *   npm run bank:verify
 */
import { ENTITIES, QUESTIONS } from '../src/outsideline/bank';
import { aliasesFor } from '../src/outsideline/logic';
import { fetchAllPages, lastCompleteSeason, verifyQuestion } from '../supabase/functions/_shared/auto/verify';
import { JOLPICA } from '../supabase/functions/_shared/auto/jolpica';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Polite fetch: space requests out and retry when the free API says wait. */
const fetchJson = async (url: string) => {
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sleep(350);
    let res: Response;
    try {
      res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'GrandPix-check/1.0' } });
    } catch (e) {
      if (attempt === 6) throw new Error(`Can't reach ${new URL(url).host} — check your internet connection (${(e as Error).message})`);
      await sleep(2000 * attempt);
      continue;
    }
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { console.log(`  (${new URL(url).host} said wait — retrying in ${3 * attempt}s)`); await sleep(3000 * attempt); continue; }
    throw new Error(`${new URL(url).host} answered HTTP ${res.status} for ${url}`);
  }
  throw new Error(`${url} is still busy after 6 tries — wait a minute and run it again`);
};
const cache = new Map<string, Promise<any>>(); // eslint-disable-line @typescript-eslint/no-explicit-any
const get = (path: string) => {
  if (!cache.has(path)) cache.set(path, fetchAllPages(JOLPICA, path, fetchJson));
  return cache.get(path)!;
};

(async () => {
  const entities = ENTITIES.map((e) => ({ ...e, aliases: aliasesFor(e, ENTITIES) }));
  const season = lastCompleteSeason(new Date());
  console.log(`Checking ${QUESTIONS.length} questions against the history database (final seasons to ${season})…\n`);
  let bad = 0;
  for (const q of QUESTIONS) {
    const v = await verifyQuestion(q, entities, get, season);
    if (v.ok) console.log(`✓ ${q.key}${v.nowConfirmed.length ? `  (pending now confirmed: ${v.nowConfirmed.join(', ')})` : ''}`);
    else {
      bad++;
      console.log(`✗ ${q.key}  ${[v.missing.length && `missing: ${v.missing.join(', ')}`, v.extra.length && `not confirmed: ${v.extra.join(', ')}`, v.unknown.length && `unknown names: ${v.unknown.join(', ')}`].filter(Boolean).join(' · ') || 'no data'}`);
    }
  }
  console.log(`\n${QUESTIONS.length - bad}/${QUESTIONS.length} agree.${bad ? ' The ✗ questions stay out of the daily lap until fixed — send me these lines.' : ''}`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(`\nStopped: ${(e as Error).message}\n`); process.exit(1); });
