import { collectionFor } from '../collection';
import { ARTS, LIVERIES as KITS } from '../cosmetics';

const count = (gs: ReturnType<typeof collectionFor>) => gs.reduce((n, g) => n + g.items.filter((i) => i.got).length, 0);

describe('collection', () => {
  it('lists every kit and art, and grows with your level', () => {
    const one = collectionFor(1, []);
    const ten = collectionFor(10, []);
    expect(one.find((g) => g.title === 'Liveries')!.items).toHaveLength(KITS.length);
    expect(one.find((g) => g.title === 'Card art')!.items).toHaveLength(ARTS.length);
    expect(count(ten)).toBeGreaterThan(count(one));
    expect(one.find((g) => g.title === 'Card art')!.items.filter((i) => i.got).map((i) => i.key)).toEqual(['helmet']);
  });
  it('keeps limited kits locked until you play their day', () => {
    const k = collectionFor(10, []).find((g) => g.title === 'Liveries')!.items.find((i) => i.key === 'monaco')!;
    expect(k.got).toBe(false);
    expect(k.why).toBe('limited');
  });
});
