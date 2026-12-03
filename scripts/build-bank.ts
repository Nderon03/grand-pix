/**
 * Builds the OUTSIDE LINE bank from the rules in src/outsideline/specs.ts:
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/build-bank.ts <cache folder>
 *
 * For every rule it asks the Jolpica history database — through the SAME checker the Autopilot runs
 * weekly — for the answers, adds any driver / team / circuit the bank doesn't know yet, then checks
 * the finished question again (verifyQuestion must agree exactly). Anything that doesn't pass, or has
 * fewer than three answers, is left out and reported. Writes src/outsideline/bank.generated.ts.
 *
 * Downloads politely (one page every ~1.3s, backing off when asked) and caches every page, so a
 * re-run is instant. Then `npm run bank:sql` turns the bank into SQL.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BASE_ENTITIES } from '../src/outsideline/bank';
import { SPECS } from '../src/outsideline/specs';
import { computeRaw, fetchAllPages, matchEntity, norm, verifyQuestion } from '../supabase/functions/_shared/auto/verify';
import type { BankQuestion, Entity } from '../supabase/functions/_shared/game/bankTypes';

const CACHE = process.argv[2] ?? '.bank-cache';
const SEASON = 2025; // the last complete season the facts run to
const BASE = 'https://api.jolpi.ca/ergast/f1';
fs.mkdirSync(CACHE, { recursive: true });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let fetched = 0;
async function fetchJson(url: string) {
  const u = new URL(url);
  const p = u.pathname.replace('/ergast/f1', '');
  const off = u.searchParams.get('offset') ?? '0';
  const file = path.join(CACHE, `${p.replace(/[^a-z0-9]+/gi, '_')}_${off}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let i = 0; i < 8; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': 'quiz-bank-builder/1.0', Accept: 'application/json' } });
    if (r.status === 429) { await sleep(30_000 * (i + 1)); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    const body = await r.json();
    fs.writeFileSync(file, JSON.stringify(body));
    fetched++;
    await sleep(1300);
    return body;
  }
  throw new Error(`rate-limited too long: ${url}`);
}
const memo = new Map<string, Promise<Record<string, unknown>>>();
const get = (p: string) => {
  if (!memo.has(p)) memo.set(p, fetchAllPages(BASE, p, fetchJson));
  return memo.get(p)! as Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};

const slug = (s: string) => norm(s).replace(/ /g, '_').slice(0, 40);

async function main() {
  // career numbers, for how famous (obvious) each driver and team is
  const races = async (p: string) => ((await get(p)) as any)?.MRData?.RaceTable?.Races ?? []; // eslint-disable-line @typescript-eslint/no-explicit-any
  const tally = new Map<string, { wins: number; podiums: number }>();
  const teamWins = new Map<string, number>();
  for (const pos of [1, 2, 3]) {
    for (const r of await races(`/results/${pos}.json`)) {
      if (Number(r.season) > SEASON) continue;
      for (const x of r.Results ?? []) {
        const n = norm(`${x.Driver.givenName} ${x.Driver.familyName}`);
        const t = tally.get(n) ?? { wins: 0, podiums: 0 };
        t.podiums++;
        if (pos === 1) { t.wins++; teamWins.set(norm(x.Constructor.name), (teamWins.get(norm(x.Constructor.name)) ?? 0) + 1); }
        tally.set(n, t);
      }
    }
  }
  const circuits = (((await get('/circuits.json')) as any)?.MRData?.CircuitTable?.Circuits ?? []) as any[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const fameDriver = (name: string) => {
    const t = tally.get(norm(name)) ?? { wins: 0, podiums: 0 };
    return Math.max(1, Math.min(10, Math.round(1 + 2 * Math.log10(1 + t.podiums) + 1.6 * Math.log10(1 + t.wins))));
  };
  const fameTeam = (name: string) => Math.max(1, Math.min(10, Math.round(1 + 2.2 * Math.log10(1 + (teamWins.get(norm(name)) ?? 0)))));

  const entities: Entity[] = [...BASE_ENTITIES];
  const ids = new Set(entities.map((e) => e.id));
  const uniqueId = (base: string) => { let id = base; let k = 2; while (ids.has(id)) id = `${base}_${k++}`; ids.add(id); return id; };
  /** a database name → an entity, adding one if the bank doesn't know it yet */
  const entityFor = (kind: Entity['kind'], raw: string): Entity => {
    const hit = matchEntity(kind, raw, entities);
    if (hit) return hit;
    let e: Entity;
    if (kind === 'driver') e = { id: uniqueId(slug(raw)), kind, name: raw, fame: fameDriver(raw), aliases: [] };
    else if (kind === 'team') {
      const name = raw.replace(/ F1 Team$/i, '').replace(/-[A-Z][\w ]*$/, '').trim() || raw;
      e = { id: uniqueId(slug(name)), kind, name, fame: fameTeam(raw), aliases: name === raw ? [] : [norm(raw)] };
    } else {
      const c = circuits.find((x) => x.circuitId === raw);
      const name = c?.circuitName ?? raw;
      // the town only (not the country: several countries have more than one circuit), and never a
      // name another circuit already answers to
      const taken = new Set(entities.filter((x) => x.kind === 'circuit').flatMap((x) => [norm(x.name), ...(x.aliases ?? []).map(norm)]));
      const aliases = [c?.Location?.locality].filter(Boolean).map((x: string) => norm(x)).filter((a: string) => !taken.has(a));
      e = { id: uniqueId(slug(raw)), kind, name, fame: 3, aliases, jolpica: raw };
    }
    entities.push(e);
    return e;
  };

  const questions: BankQuestion[] = [];
  const dropped: string[] = [];
  for (const spec of SPECS) {
    try {
      const raw = await computeRaw(spec.check, get, SEASON);
      const answers = [...new Set(raw.names.filter(Boolean).map((n) => entityFor(raw.kind, n).id))];
      const all = [...new Set([...answers, ...(spec.pending ?? [])])];
      const q: BankQuestion = { ...spec, answers: all };
      const v = await verifyQuestion(q, entities, get, SEASON);
      if (!v.ok) { dropped.push(`${spec.key}: checker disagrees (${JSON.stringify(v)})`); continue; }
      if (answers.length < 3) { dropped.push(`${spec.key}: only ${answers.length} answer(s)`); continue; }
      questions.push(q);
      console.log(`✓ ${spec.key.padEnd(26)} ${String(answers.length).padStart(3)} answers  (${fetched} pages fetched so far)`);
    } catch (e) {
      dropped.push(`${spec.key}: ${(e as Error).message}`);
    }
  }

  // only entities some question uses (plus the hand-made base ones) go in the bank
  const used = new Set(questions.flatMap((q) => q.answers));
  const keep = entities.filter((e) => BASE_ENTITIES.includes(e) || used.has(e.id));
  const out = `// Generated by scripts/build-bank.ts from src/outsideline/specs.ts and the Jolpica history database.
// Facts to the end of ${SEASON}. Do not edit by hand: change the rules in specs.ts and re-run.
import type { BankQuestion, Entity } from '@game/bankTypes.ts';

export const ENTITIES: Entity[] = ${JSON.stringify(keep, null, 1)};

export const QUESTIONS: BankQuestion[] = ${JSON.stringify(questions, null, 1)};
`;
  fs.writeFileSync(path.join(__dirname, '../src/outsideline/bank.generated.ts'), out);
  console.log(`\n${questions.length} questions, ${keep.length} entities (${keep.length - BASE_ENTITIES.length} new). Pages fetched this run: ${fetched}.`);
  if (dropped.length) console.log(`Left out (${dropped.length}):\n  ${dropped.join('\n  ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
