import { ENTITIES, QUESTIONS } from '../bank';
import { aliasesFor, norm, points, rarity, search, shareText, tierFor } from '../logic';

describe('the bank', () => {
  it('every answer is a known entity of the right kind, with no duplicates', () => {
    const byId = new Map(ENTITIES.map((e) => [e.id, e]));
    expect(byId.size).toBe(ENTITIES.length);
    for (const q of QUESTIONS) {
      expect(new Set(q.answers).size).toBe(q.answers.length);
      for (const a of q.answers) {
        expect(byId.get(a)?.kind).toBe(q.kind);
      }
    }
    expect(new Set(QUESTIONS.map((q) => q.key)).size).toBe(QUESTIONS.length);
  });
  it('has enough of each difficulty for a varied lap', () => {
    for (const d of ['easy', 'medium', 'hard']) expect(QUESTIONS.filter((q) => q.difficulty === d).length).toBeGreaterThanOrEqual(5);
  });
  it('no two entities can be typed the same way', () => {
    const seen = new Map<string, string>();
    for (const e of ENTITIES) {
      for (const a of aliasesFor(e, ENTITIES)) {
        const key = `${e.kind}:${a}`;
        expect(seen.get(key) ?? e.id).toBe(e.id);
        seen.set(key, e.id);
      }
    }
  });
});

describe('matching', () => {
  it('surnames work only when they are unique', () => {
    const senna = ENTITIES.find((e) => e.id === 'senna')!;
    const hill = ENTITIES.find((e) => e.id === 'damon_hill')!;
    expect(aliasesFor(senna, ENTITIES)).toContain('senna');
    expect(aliasesFor(hill, ENTITIES)).not.toContain('hill');
  });
  it('accents and capitals don’t matter', () => {
    expect(norm('Mika Häkkinen')).toBe('mika hakkinen');
    const hits = search(ENTITIES, 'driver', 'hakk');
    expect(hits[0].id).toBe('hakkinen');
  });
  it('type-ahead stays inside the question’s kind', () => {
    expect(search(ENTITIES, 'team', 'ferr').map((e) => e.id)).toEqual(['ferrari']);
    expect(search(ENTITIES, 'circuit', 'spa').map((e) => e.id)).toContain('spa');
  });
});

describe('scoring', () => {
  it('rarer answers score more; any right answer scores at least 10; the Final Corner doubles', () => {
    expect(points(1, 30, 0, false).points).toBeGreaterThan(points(20, 30, 0, false).points);
    expect(points(30, 30, 1, false).points).toBe(10);
    expect(points(1, 30, 0, true).points).toBe(points(1, 30, 0, false).points * 2);
  });
  it('the first player of the day doesn’t get 100 for the obvious answer', () => {
    expect(points(1, 1, 0.5, false).points).toBeLessThan(40);
  });
  it('tiers go from a clean lap to round the outside', () => {
    expect(tierFor(false, 1)).toBe('wrong');
    expect(tierFor(true, rarity(10))).toBe('clean');
    expect(tierFor(true, rarity(100))).toBe('outside');
    expect(tierFor(true, rarity(200, true))).toBe('outside');
  });
  it('share text is spoiler-free (no answers)', () => {
    expect(shareText('2027-03-01', [{ correct: true, points: 90 }, { correct: false, points: 0 }], 90)).toBe('OUTSIDE LINE · 2027-03-01\n🟪⬛  90 pts\nGRAND PIX');
  });
});
