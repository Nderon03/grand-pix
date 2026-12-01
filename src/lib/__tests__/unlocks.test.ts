import { showcaseChoice, unlockNews } from '../unlocks';

describe('unlock news', () => {
  it('nothing new → nothing to show', () => {
    expect(unlockNews({ level: 3, eventTier: 0, titles: [] }, { level: 3, eventTier: 0, titles: [] })).toBeNull();
  });
  it('a level up lists everything that level opened', () => {
    const n = unlockNews({ level: 1, eventTier: 0, titles: [] }, { level: 2, eventTier: 0, titles: [] })!;
    expect(n.levelUp).toBe(true);
    expect(n.items.map((i) => i.name)).toEqual(['Electric Blue livery', 'Speed lines pattern', 'Shine effect']);
  });
  it('a better Crown Jewel finish and a new title show up too', () => {
    const n = unlockNews({ level: 4, eventTier: 1, titles: [] }, { level: 4, eventTier: 4, titles: ['crown_winner', 'send_it_merchant'] })!;
    expect(n.eventUp).toBe(true);
    expect(n.items.map((i) => i.key)).toEqual(['fireworks', 'champagne', 'send_it_merchant', 'crown_winner']);
    expect(showcaseChoice(n.items)).toEqual({ card_effect: 'fireworks', card_title: 'send_it_merchant' });
  });
});
