import { HELMETS, LIVERIES, lookFor, nextUnlock } from '../cosmetics';

describe('driver card looks', () => {
  it('defaults: carbon, stripe, no number', () => {
    expect(lookFor(null, 1)).toMatchObject({ livery: { key: 'carbon' }, helmet: { key: 'stripe' }, number: null, tagline: null });
  });
  it('shows what you picked once unlocked', () => {
    const l = lookFor({ livery: 'gold_rush', helmet: 'star', car_number: 44, tagline: '  Box box  ', fav_driver: 'norris' }, 8);
    expect(l).toMatchObject({ livery: { key: 'gold_rush' }, helmet: { key: 'star' }, number: 44, tagline: 'Box box', favDriver: 'norris' });
  });
  it("anything not unlocked yet shows the default to everyone (can't be faked)", () => {
    const l = lookFor({ livery: 'purple_sector', helmet: 'chequer', car_number: 1 }, 4);
    expect(l.livery.key).toBe('carbon');
    expect(l.helmet.key).toBe('stripe');
    expect(l.number).toBeNull(); // number 1 is for Legends
    expect(lookFor({ car_number: 1 }, 10).number).toBe(1);
    expect(lookFor({ car_number: 100 }, 10).number).toBeNull();
  });
  it('every level up to Legend has something to unlock', () => {
    expect(nextUnlock(1)).toEqual({ level: 2, items: ['Electric Blue livery'] });
    expect(nextUnlock(9)!.items).toEqual(['Chequered livery', 'Chequer helmet', 'race number 1']);
    expect(nextUnlock(10)).toBeNull();
  });
  it('keys are unique and level 1 always has a choice', () => {
    expect(new Set(LIVERIES.map((l) => l.key)).size).toBe(LIVERIES.length);
    expect(new Set(HELMETS.map((h) => h.key)).size).toBe(HELMETS.length);
    expect(LIVERIES.filter((l) => l.unlock === 1).length).toBeGreaterThan(1);
  });
});
