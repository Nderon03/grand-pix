import { driverOfTheDay, parseFeed } from '../f1news';

const entries = [
  { id: 'ver', name: 'Max Verstappen' }, { id: 'nor', name: 'Lando Norris' }, { id: 'hul', name: 'Nico Hülkenberg' },
  { id: 'had', name: 'Isack Hadjar' }, { id: 'lec', name: 'Charles Leclerc' },
];
const start = '2026-12-06T13:00:00Z';
const item = (title: string, description = '', at: string | null = null) => ({ title, description, at });

describe('F1 news feed', () => {
  it('reads titles, descriptions and dates (with or without CDATA)', () => {
    const xml = `<rss><channel><title>Latest F1 News</title>
      <item><title> Bearman assesses Haas&#39; chances </title><description>At the Abu Dhabi Grand Prix.</description></item>
      <item><title><![CDATA[Hadjar voted Driver of the Day]]></title><pubDate>Sun, 06 Dec 2026 15:10:00 GMT</pubDate></item>
    </channel></rss>`;
    expect(parseFeed(xml)).toEqual([
      { title: "Bearman assesses Haas' chances", description: 'At the Abu Dhabi Grand Prix.', at: null },
      { title: 'Hadjar voted Driver of the Day', description: '', at: '2026-12-06T15:10:00.000Z' },
    ]);
  });
});

describe('Driver of the Day', () => {
  const name = 'Abu Dhabi Grand Prix';
  it('takes a clear official headline about this race', () => {
    expect(driverOfTheDay([item('Hadjar voted Driver of the Day in Abu Dhabi')], entries, start, name)?.driverId).toBe('had');
    expect(driverOfTheDay([item('Driver of the Day: Hülkenberg wins the fan vote', 'After the Abu Dhabi Grand Prix')], entries, start, name)?.driverId).toBe('hul');
    expect(driverOfTheDay([item('Norris named Driver of the Day', '', '2026-12-06T15:00:00Z')], entries, start, name)?.driverId).toBe('nor');
  });
  it('ignores anything that is not a clear win for one driver', () => {
    const none = (title: string, desc = 'Abu Dhabi Grand Prix', at: string | null = null) => driverOfTheDay([item(title, desc, at)], entries, start, name);
    expect(none('Who will be your Driver of the Day?')).toBeNull();
    expect(none('Vote now for Driver of the Day')).toBeNull();
    expect(none('Verstappen misses out on Driver of the Day')).toBeNull();
    expect(none('Norris and Leclerc share Driver of the Day honours')).toBeNull(); // two drivers, no clear win word
    expect(none('Verstappen beats Norris to win Driver of the Day')).toBeNull(); // two drivers named
    expect(none('Bearman voted Driver of the Day')).toBeNull(); // not in this race's entry list
    expect(none('Verstappen voted Driver of the Day', 'In Qatar')).toBeNull(); // undated and about another race
    expect(none('Verstappen voted Driver of the Day', '', '2026-11-29T16:00:00Z')).toBeNull(); // dated before lights out
  });
  it('needs every winning headline to agree', () => {
    expect(driverOfTheDay([item('Hadjar voted Driver of the Day in Abu Dhabi'), item('Leclerc wins Driver of the Day in Abu Dhabi')], entries, start, name)).toBeNull();
    expect(driverOfTheDay([item('Hadjar voted Driver of the Day in Abu Dhabi'), item('Why Hadjar won Driver of the Day in Abu Dhabi')], entries, start, name)?.driverId).toBe('had');
  });
});
