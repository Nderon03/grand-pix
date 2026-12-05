import { cardDue, changedReports, collectDue, mondayOf, recheckDue, reminderDue, watchLists, MESSAGES } from '../plan';
import { drivers } from '../../game/__tests__/fixtures';

const H = 3_600_000;

describe('timing', () => {
  it('cards go out on the Monday of race week', () => {
    expect(mondayOf('2027-03-12T15:30:00Z')).toBe('2027-03-08T00:00:00.000Z'); // Friday → Monday
    expect(mondayOf('2027-03-08T09:00:00Z')).toBe('2027-03-08T00:00:00.000Z'); // Monday itself
    expect(cardDue('2027-03-12T15:30:00Z', Date.parse('2027-03-07T23:00:00Z'))).toBe(false);
    expect(cardDue('2027-03-12T15:30:00Z', Date.parse('2027-03-08T00:15:00Z'))).toBe(true);
  });
  it('reminders an hour before; results 20 minutes after; re-checks hourly for a week', () => {
    const lock = '2027-03-14T15:00:00Z';
    expect(reminderDue(lock, Date.parse(lock) - 2 * H)).toBe(false);
    expect(reminderDue(lock, Date.parse(lock) - 0.5 * H)).toBe(true);
    expect(reminderDue(lock, Date.parse(lock) + 1)).toBe(false);
    const end = '2027-03-14T17:00:00Z';
    expect(collectDue(end, Date.parse(end) + 10 * 60_000)).toBe(false);
    expect(collectDue(end, Date.parse(end) + 25 * 60_000)).toBe(true);
    const at = (h: number) => new Date(Date.parse(end) + h * H).toISOString();
    // provisional (first 3 hours): every 15 minutes
    expect(recheckDue(end, Date.parse(end) + 1 * H, at(0.9))).toBe(false);
    expect(recheckDue(end, Date.parse(end) + 1 * H, at(0.75))).toBe(true);
    // always once just after the 3-hour mark, then hourly
    expect(recheckDue(end, Date.parse(end) + 3.01 * H, at(2.95))).toBe(true);
    expect(recheckDue(end, Date.parse(end) + 3.5 * H, at(3.01))).toBe(false);
    expect(recheckDue(end, Date.parse(end) + 4.1 * H, at(3.01))).toBe(true);
    expect(recheckDue(end, Date.parse(end) + 8 * 24 * H, null)).toBe(false);
  });
});

describe('watch lists', () => {
  const entries = drivers.map((d) => ({ id: d.id, teamId: d.teamId }));
  it('picks drivers near the cut-offs from recent form', () => {
    const form = new Map(drivers.map((d, i) => [d.id, { quali: [i + 1], race: [i + 1] }]));
    const w = watchLists(entries, form, 3);
    expect(w.q3Watch).toEqual(['d10']); // 10th on average: right on the Q3 bubble
    expect(w.q1Watch).toHaveLength(4);
    for (const id of w.q1Watch) expect(Number(id.slice(1))).toBeGreaterThanOrEqual(14);
    expect(w.topTenWatch).toHaveLength(1);
    expect(w.teammateBattles).toHaveLength(2);
    for (const [a, b] of w.teammateBattles) expect(drivers.find((d) => d.id === a)!.teamId).toBe(drivers.find((d) => d.id === b)!.teamId);
  });
  it('rotates teammate battles week to week', () => {
    const form = new Map();
    const a = watchLists(entries, form, 1).teammateBattles.map((p) => p.join());
    const b = watchLists(entries, form, 2).teammateBattles.map((p) => p.join());
    expect(a).not.toEqual(b);
  });
});

describe('reports and messages', () => {
  it('writes a report only when a source changes its answer', () => {
    const existing = [{ questionId: 'q', source: 'openf1', answer: ['a'] as string[], createdAt: '2027-01-01T00:00:00Z' }];
    expect(changedReports(existing, [{ questionId: 'q', source: 'openf1', answer: ['a'], createdAt: 'x' }])).toHaveLength(0);
    expect(changedReports(existing, [{ questionId: 'q', source: 'openf1', answer: ['b'], createdAt: 'x' }])).toHaveLength(1);
    expect(changedReports(existing, [{ questionId: 'q', source: 'jolpica', answer: ['a'], createdAt: 'x' }])).toHaveLength(1);
  });
  it('notifications never contain a result', () => {
    expect(MESSAGES.results('Race', 'Bahrain Grand Prix').body).toBe('Race · Bahrain Grand Prix. Tap to reveal.');
  });
});

describe('score updates', () => {
  it('say by how much, either way', () => {
    expect(MESSAGES.correctedBy('Abu Dhabi', 'Race', 3, 41)).toEqual({ title: 'Score updated: +3 pts', body: 'An official change at Abu Dhabi gave you 3 pts. Race: 41 pts.' });
    expect(MESSAGES.correctedBy('Abu Dhabi', 'Race', -1, 12).title).toBe('Score updated: -1 pt');
  });
});
