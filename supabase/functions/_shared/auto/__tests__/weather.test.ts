import { circuitLocation, forecastUrl, rainChance } from '../weather';
import { buildWeekendCard } from '../../game/templates';
import { weekend } from '../../game/__tests__/fixtures';

describe('race-day forecast', () => {
  const json = { hourly: { time: ['2027-03-14T13:00', '2027-03-14T14:00', '2027-03-14T15:00', '2027-03-14T16:00', '2027-03-14T17:00', '2027-03-14T18:00'], precipitation_probability: [90, 10, 20, 65, 30, 95] } };

  it('the highest chance of rain while the race is on', () => {
    expect(rainChance(json, '2027-03-14T15:00:00Z')).toBe(0.65);
    expect(rainChance(json, '2027-03-14T14:30:00Z')).toBe(0.65);
    expect(rainChance({}, '2027-03-14T15:00:00Z')).toBeNull();
    expect(rainChance(null, '2027-03-14T15:00:00Z')).toBeNull();
  });

  it('circuit location and the forecast URL', () => {
    expect(circuitLocation({ MRData: { RaceTable: { Races: [{ Circuit: { Location: { lat: '-37.8497', long: '144.968' } } }] } } })).toEqual({ lat: -37.8497, lon: 144.968 });
    expect(circuitLocation(null)).toBeNull();
    expect(forecastUrl(-37.8497, 144.968, '2027-03-14T04:00:00Z')).toContain('start_date=2027-03-14');
  });

  it('a wet forecast makes "Yes" to inters cheaper and says so', () => {
    const dry = buildWeekendCard(weekend(false)).find((q) => q.key === 'r_wet')!;
    const wet = buildWeekendCard({ ...weekend(false), rainChance: 0.7 }).find((q) => q.key === 'r_wet')!;
    expect(wet.prompt).toMatch(/70% chance of rain/);
    expect(wet.options.find((o) => o.key === 'yes')!.points).toBeLessThan(dry.options.find((o) => o.key === 'yes')!.points);
    expect(dry.prompt).toBe('Will inters or wets be used?');
  });
});
