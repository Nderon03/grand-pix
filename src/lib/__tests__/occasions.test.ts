import { occasionsFor } from '../occasions';
import { lookFor, lockedChoices, titleEarned, TITLES } from '../cosmetics';

const names = new Map([['w1', 'Monaco Grand Prix'], ['w2', 'British Grand Prix'], ['w3', 'Abu Dhabi Grand Prix']]);

test('only the weekends you played', () => {
  expect(occasionsFor('me', [{ event: 'w2', user_id: 'me' }, { event: 'w1', user_id: 'you' }], names)).toEqual([]);
  expect(occasionsFor('me', [{ event: 'w1', user_id: 'me' }, { event: 'w3', user_id: 'me' }], names).map((o) => o.key)).toEqual(['occ_monaco', 'occ_finale']);
});

test('limited items need the occasion, whatever your level or Crown Jewel tier', () => {
  const ch = { livery: 'monaco', card_pattern: 'finale', card_title: 'monte_carlo' };
  const none = lookFor(ch, 10, [], 4);
  expect([none.livery.key, none.pattern.key, none.title]).toEqual(['carbon', 'stripes', null]);
  const got = lookFor(ch, 1, occasionsFor('me', [{ event: 'w1', user_id: 'me' }, { event: 'w3', user_id: 'me' }], names));
  expect([got.livery.key, got.pattern.key, got.title?.key]).toEqual(['monaco', 'finale', 'monte_carlo']);
  expect(lockedChoices(ch, 10, [], 4).map((l) => l.why)).toEqual(['playing the Monaco weekend', 'playing the season finale in Abu Dhabi', 'playing the Monaco weekend']);
  expect(titleEarned(TITLES.find((t) => t.key === 'season_closer')!, 10, [], 4)).toBe(false);
});
