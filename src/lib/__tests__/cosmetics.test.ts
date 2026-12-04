import { ARTS, EFFECTS, HELMETS, LIVERIES, PATTERNS, TITLES, lookFor, nextUnlock } from '../cosmetics';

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
    expect(nextUnlock(1)).toEqual({ level: 2, items: ['Electric Blue livery', 'Speed lines pattern', 'Shine effect'] });
    expect(nextUnlock(9)!.items).toEqual(['Chequered livery', 'Holo livery', 'Chequer design', 'Holographic effect', 'race number 1']);
    expect(nextUnlock(10)).toBeNull();
  });
  it('keys are unique and level 1 always has a choice', () => {
    expect(new Set(LIVERIES.map((l) => l.key)).size).toBe(LIVERIES.length);
    expect(new Set(HELMETS.map((h) => h.key)).size).toBe(HELMETS.length);
    expect(LIVERIES.filter((l) => l.unlock === 1).length).toBeGreaterThan(1);
  });
});

describe('card extras', () => {
  const badges = [{ key: 'send_it', tier: 'Silver' }, { key: 'podium', tier: null }, { key: 'push', tier: 'Bronze' }];
  it('art, pattern and effect unlock by level; locked ones show the default', () => {
    expect(lookFor({ card_art: 'car', card_pattern: 'flag', card_effect: 'sparks' }, 4)).toMatchObject({ art: { key: 'helmet' }, pattern: { key: 'stripes' }, effect: { key: 'none' } });
    expect(lookFor({ card_art: 'car', card_pattern: 'flag', card_effect: 'sparks' }, 9)).toMatchObject({ art: { key: 'car' }, pattern: { key: 'flag' }, effect: { key: 'sparks' } });
  });
  it('titles need the badge tier (or level), checked against the owner\'s real badges', () => {
    expect(lookFor({ card_title: 'send_it_merchant' }, 1, badges).title?.name).toBe('Send It Merchant');
    expect(lookFor({ card_title: 'late_braker' }, 1, badges).title).toBeNull(); // push is only Bronze
    expect(lookFor({ card_title: 'podium_prophet' }, 1, badges).title).toBeNull();
    expect(lookFor({ card_title: 'send_it_merchant' }, 1).title).toBeNull(); // no badges known → no title
    expect(lookFor({ card_title: 'legend' }, 10).title?.name).toBe('Living Legend');
  });
  it('keys are unique and level 1 has a choice of pattern', () => {
    for (const list of [ARTS, PATTERNS, EFFECTS, TITLES]) expect(new Set(list.map((x: { key: string }) => x.key)).size).toBe(list.length);
    expect(PATTERNS.filter((p) => p.unlock === 1).length).toBeGreaterThan(1);
  });
});


describe('trying it on', () => {
  const { tryOnLook, lockedChoices, keepUnlocked } = require('../cosmetics');
  it('the preview shows locked picks; the list says what opens them; saving keeps only unlocked ones', () => {
    const picks = { livery: 'chequered', helmet: 'stripe', card_art: 'car', card_effect: 'shimmer', card_title: 'oracle', car_number: 1 };
    expect(tryOnLook(picks)).toMatchObject({ livery: { key: 'chequered' }, art: { key: 'car' }, title: { key: 'oracle' }, number: 1 });
    const locked = lockedChoices(picks, 3, []).map((l: { field: string }) => l.field);
    expect(locked).toEqual(['livery', 'card_art', 'car_number', 'card_title']);
    expect(keepUnlocked(picks, { livery: 'racing_red', car_number: 44 }, 3, [])).toMatchObject({ livery: 'racing_red', helmet: 'stripe', card_art: null, card_effect: 'shimmer', card_title: null, car_number: 44 });
    expect(lockedChoices(picks, 10, [{ key: 'podium', tier: 'Gold' }])).toEqual([]);
  });
});

describe('crown jewel items', () => {
  it('open with your best Crown Jewel finish, not your level', () => {
    const picks = { card_pattern: 'crown', card_effect: 'champagne', card_title: 'crown_winner' };
    expect(lookFor(picks, 10, [], 0)).toMatchObject({ pattern: { key: 'stripes' }, effect: { key: 'none' }, title: null });
    expect(lookFor(picks, 1, [], 1)).toMatchObject({ pattern: { key: 'crown' }, effect: { key: 'none' }, title: null, eventTier: 1 });
    expect(lookFor(picks, 1, [], 4)).toMatchObject({ pattern: { key: 'crown' }, effect: { key: 'champagne' }, title: { key: 'crown_winner' } });
    expect(lookFor({ card_effect: 'fireworks', card_title: 'big_occasion' }, 1, [], 3)).toMatchObject({ effect: { key: 'fireworks' }, title: { key: 'big_occasion' } });
  });
  it('say how to earn them when tried on, and never show up as level unlocks', () => {
    const { lockedChoices } = require('../cosmetics');
    expect(lockedChoices({ card_effect: 'champagne', card_title: 'big_occasion' }, 10, [], 2)).toEqual([
      { field: 'card_effect', name: 'Champagne effect', why: 'winning a Crown Jewel' },
      { field: 'card_title', name: '“Big Occasion Driver” title', why: 'finishing top 3 at a Crown Jewel' },
    ]);
    for (let l = 1; l < 10; l++) expect(nextUnlock(l)?.items.join() ?? '').not.toMatch(/Crown Jewel|Fireworks|Champagne/);
  });
});
