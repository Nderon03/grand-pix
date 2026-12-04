/**
 * Limited cosmetics: earned only by playing a particular real weekend (Monaco, the season finale).
 * Miss it and you wait a year. Worked out from global score rows like Crown Jewel tiers, so they
 * can't be faked. Pure; see __tests__/occasions.test.ts.
 */
export interface Occasion { key: string; name: string; how: string; weekend: RegExp }
export const OCCASIONS: Occasion[] = [
  { key: 'occ_monaco', name: 'Monaco', how: 'playing the Monaco weekend', weekend: /monaco/i },
  { key: 'occ_finale', name: 'the season finale', how: 'playing the season finale in Abu Dhabi', weekend: /abu dhabi/i },
];
export const occasion = (key: string | undefined) => OCCASIONS.find((o) => o.key === key);

/** the occasions someone played, shaped like badges so cosmetics can check them the same way */
export function occasionsFor(userId: string, rows: { event: string; user_id: string }[], weekendNames: Map<string, string>): { key: string; tier: string }[] {
  const played = new Set(rows.filter((r) => r.user_id === userId).map((r) => weekendNames.get(r.event) ?? ''));
  return OCCASIONS.filter((o) => [...played].some((n) => o.weekend.test(n))).map((o) => ({ key: o.key, tier: 'Gold' }));
}
