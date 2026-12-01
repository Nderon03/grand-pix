import { FLAG_COLORS, countryOf } from '../flags';

describe('flags', () => {
  it('every current Grand Prix gets its country', () => {
    const want: Record<string, string> = {
      'Abu Dhabi Grand Prix': 'uae', 'Australian Grand Prix': 'australia', 'Austrian Grand Prix': 'austria', 'Azerbaijan Grand Prix': 'azerbaijan',
      'Barcelona Grand Prix': 'spain', 'Belgian Grand Prix': 'belgium', 'Brazilian Grand Prix': 'brazil', 'British Grand Prix': 'uk',
      'Canadian Grand Prix': 'canada', 'Chinese Grand Prix': 'china', 'Dutch Grand Prix': 'netherlands', 'Hungarian Grand Prix': 'hungary',
      'Italian Grand Prix': 'italy', 'Japanese Grand Prix': 'japan', 'Las Vegas Grand Prix': 'usa', 'Mexico City Grand Prix': 'mexico',
      'Miami Grand Prix': 'usa', 'Monaco Grand Prix': 'monaco', 'Qatar Grand Prix': 'qatar', 'Singapore Grand Prix': 'singapore',
      'Spanish Grand Prix': 'spain', 'United States Grand Prix': 'usa', 'Saudi Arabian Grand Prix': 'saudi', 'Emilia Romagna Grand Prix': 'italy',
      'Bahrain Grand Prix': 'bahrain',
    };
    for (const [name, country] of Object.entries(want)) expect([name, countryOf(name)]).toEqual([name, country]);
  });
  it('"X Grand Prix in Y" flies the host country\'s flag; unknown names get none', () => {
    expect(countryOf('Bahrain Grand Prix in Malaysia')).toBe('malaysia');
    expect(countryOf('Grand Prix of Somewhere')).toBeNull();
  });
  it('every country has banner colours', () => {
    for (const c of Object.values(FLAG_COLORS)) expect(c).toHaveLength(3);
  });
});
