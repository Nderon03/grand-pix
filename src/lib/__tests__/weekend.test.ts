import { defaultSection, gridIsSet, nextLock, sectionProgress, shielded } from '../weekend';
import type { PickRow, QuestionRow, SessionRow, Weekend } from '../types';

const T = Date.parse('2027-03-13T12:00:00Z');
const at = (h: number) => new Date(T + h * 3_600_000).toISOString();
const session = (id: string, kind: SessionRow['kind'], startH: number, over: Partial<SessionRow> = {}): SessionRow => ({
  id, weekend_id: 'w', kind, scheduled_start: at(startH), moved_start: null, locked_early_at: null, locks_at: at(startH), ends_at: at(startH + 1.5),
  status: 'open', cancelled: false, settled_at: null, ...over,
});
const weekend = (sessions: SessionRow[]): Weekend => ({ id: 'w', season_id: 's', round: 1, name: 'Test GP', sprint: false, status: 'published', cancelled: false, sessions });
const q = (id: string, session_id: string, picks_allowed = 1): QuestionRow => ({
  id, weekend_id: 'w', session_id, scored_session_id: session_id, key: id, kind: 'winner', prompt: '', sort: 0, pushable: picks_allowed === 1, admin_confirm_only: false,
  multi_correct: false, picks_allowed, ordered: false, order_bonus: 0, about: [], is_weekend: false, status: 'open', correct_option_ids: [], void_option_ids: [], void_reason: null, options: [],
});
const p = (question_id: string, session_id: string, slot = 1, is_push = false): PickRow => ({ user_id: 'u', question_id, slot, option_id: `o${slot}`, weekend_id: 'w', session_id, is_push, picked_at: at(-1) });

describe('weekend helpers', () => {
  const w = weekend([session('quali', 'qualifying', 4), session('race', 'race', 28)]);
  it('opens on the next section still open; the latest once everything has locked', () => {
    expect(defaultSection(w, T)!.id).toBe('quali');
    expect(defaultSection(w, T + 10 * 3_600_000)!.id).toBe('race');
    expect(defaultSection(w, T + 40 * 3_600_000)!.id).toBe('race');
    expect(nextLock(w, T + 40 * 3_600_000)).toBeUndefined();
  });
  it('counts the podium as one question, answered once all three are in', () => {
    const qs = [q('win', 'race'), q('pod', 'race', 3)];
    expect(sectionProgress(qs, [p('win', 'race', 1, true), p('pod', 'race', 1)], 'race')).toMatchObject({ needed: 2, made: 1, done: false });
    expect(sectionProgress(qs, [p('win', 'race'), p('pod', 'race', 1), p('pod', 'race', 2), p('pod', 'race', 3)], 'race').done).toBe(true);
  });
  it('"the grid’s set" once qualifying has finished and the race is still open — never before', () => {
    const race = w.sessions[1];
    expect(gridIsSet(w, race, T + 5 * 3_600_000)).toBe(false); // qualifying still running
    expect(gridIsSet(w, race, T + 6 * 3_600_000)).toBe(true);
    expect(gridIsSet(w, race, T + 29 * 3_600_000)).toBe(false); // race locked
    expect(gridIsSet(w, w.sessions[0], T + 6 * 3_600_000)).toBe(false);
  });
  it('Spoiler Shield is per session', () => {
    const s = session('race', 'race', 0, { status: 'settled' });
    expect(shielded(s, true, new Set())).toBe(true);
    expect(shielded(s, true, new Set(['race']))).toBe(false);
    expect(shielded(s, false, new Set())).toBe(false);
  });
});

describe('lap bar and race control', () => {
  const { sectorState, raceControlMessages } = require('../weekend');
  const w = weekend([session('quali', 'qualifying', 2), session('race', 'race', 28)]);
  const qs = [q('pole', 'quali'), q('win', 'race')];
  it('colours sectors like sector times', () => {
    expect(sectorState(w.sessions[0], qs, [], new Set(), T)).toBe('empty');
    expect(sectorState(w.sessions[0], qs, [p('pole', 'quali')], new Set(), T)).toBe('started');
    expect(sectorState(w.sessions[0], qs, [p('pole', 'quali')], new Set(['quali']), T)).toBe('confirmed');
    expect(sectorState(w.sessions[0], qs, [p('pole', 'quali', 1, true)], new Set(['quali']), T)).toBe('push');
    expect(sectorState(w.sessions[0], qs, [], new Set(), T + 3 * 3_600_000)).toBe('locked');
  });
  it('race control warns when Parc Fermé is close, and never says a result', () => {
    const msgs = raceControlMessages({ weekend: w, questions: qs, picks: [], confirmed: new Set(), friendsReady: 2, groupName: 'Pit Wall', resultsIn: 1, now: T + 1.5 * 3_600_000 });
    expect(msgs[0]).toMatchObject({ tone: 'caution' });
    expect(msgs[0].text).toMatch(/QUALIFYING: PARC FERMÉ IN 30 MIN: 1 PICKS TO GO/);
    expect(msgs.map((m: { text: string }) => m.text).join(' ')).toMatch(/2 IN PIT WALL ON THE GRID.*TAP TO REVEAL/);
  });
});

describe('provisional results', () => {
  it('are provisional for 3 hours after the session, then final', () => {
    const { resultsFinal, finalAt } = require('../weekend');
    const s = { ends_at: '2026-12-06T15:00:00Z' };
    expect(resultsFinal(s, Date.parse('2026-12-06T15:40:00Z'))).toBe(false);
    expect(resultsFinal(s, Date.parse('2026-12-06T18:00:00Z'))).toBe(true);
    expect(finalAt(s)).toBe('2026-12-06T18:00:00.000Z');
  });
});
