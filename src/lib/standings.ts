/**
 * League tables, worked out on the device from score rows so Spoiler Shield can leave out every
 * session you haven't revealed yet (a server total would give the result away). Pure, unit-tested.
 */
import type { LeaderRow, ScoreRow } from './types';

export interface SeasonScoreRow { user_id: string; points: number; correct: number; bold_correct: number; first_pick_at: string }

export function standings(
  rows: ScoreRow[],
  hiddenSessions: Set<string>,
  names: Map<string, { display_name: string; username: string }>,
  seasonRows: SeasonScoreRow[] = [],
): LeaderRow[] {
  const by = new Map<string, LeaderRow & { first: string; weekendSet: Set<string> }>();
  const get = (userId: string, first: string) => {
    let r = by.get(userId);
    if (!r) {
      const p = names.get(userId);
      r = { user_id: userId, display_name: p?.display_name ?? 'Someone', username: p?.username ?? '', points: 0, correct: 0, bold_correct: 0, exact_podiums: 0, weekends: 0, first, weekendSet: new Set() };
      by.set(userId, r);
    }
    if (first < r.first) r.first = first;
    return r;
  };
  for (const s of rows) {
    if (hiddenSessions.has(s.session_id)) continue;
    const r = get(s.user_id, s.first_pick_at);
    r.points += s.points;
    r.correct += s.correct;
    r.bold_correct += s.bold_correct;
    r.exact_podiums += s.exact_podiums;
    r.weekendSet.add(s.weekend_id);
  }
  for (const s of seasonRows) {
    const r = get(s.user_id, s.first_pick_at);
    r.points += s.points;
    r.correct += s.correct;
    r.bold_correct += s.bold_correct;
  }
  return [...by.values()]
    .sort((a, b) => b.points - a.points || b.correct - a.correct || b.bold_correct - a.bold_correct || a.first.localeCompare(b.first))
    .map(({ first: _f, weekendSet, ...r }) => ({ ...r, weekends: weekendSet.size }));
}
