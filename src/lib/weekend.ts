/**
 * Pure helpers for the Weekend Card screens (no React): which section is next, progress per
 * section, Spoiler Shield, the "grid's set" nudge, short tab labels. Unit-tested.
 */
import { SECTION_LABEL, type Section } from '@game/types.ts';
import type { PickRow, QuestionRow, SessionRow, Weekend } from './types';

export const sectionLabel = (k: Section) => SECTION_LABEL[k];

/** The section to open first: the next one still open for picks, else the latest one. */
export function defaultSection(w: Weekend, now: number): SessionRow | undefined {
  const live = w.sessions.filter((s) => !s.cancelled);
  return live.find((s) => Date.parse(s.locks_at) > now) ?? live[live.length - 1];
}

/** The next moment picks close anywhere on this weekend. */
export function nextLock(w: Weekend, now: number): SessionRow | undefined {
  return w.sessions.filter((s) => !s.cancelled && Date.parse(s.locks_at) > now).sort((a, b) => Date.parse(a.locks_at) - Date.parse(b.locks_at))[0];
}

/** How many picks a section needs (the podium counts as 3) and how many you've made. */
export function sectionProgress(questions: QuestionRow[], picks: PickRow[], sessionId: string) {
  const qs = questions.filter((q) => q.session_id === sessionId && q.status !== 'void');
  const needed = qs.reduce((n, q) => n + q.picks_allowed, 0);
  const made = picks.filter((p) => p.session_id === sessionId && qs.some((q) => q.id === p.question_id)).length;
  const push = picks.find((p) => p.session_id === sessionId && p.is_push);
  return { needed, made, done: needed > 0 && made >= needed, push };
}

/** Results of this section are hidden until you tap (Spoiler Shield is per session). */
export function shielded(session: SessionRow, spoilerFree: boolean, revealed: Set<string>): boolean {
  return session.status === 'settled' && spoilerFree && !revealed.has(session.id);
}

/**
 * "The grid's set": qualifying (or Sprint Qualifying) is over and the next section — the race or
 * Sprint — is still open. Spoiler-free: it never says what happened.
 */
export function gridIsSet(w: Weekend, session: SessionRow, now: number): boolean {
  const before: Partial<Record<Section, Section>> = { race: 'qualifying', sprint: 'sprint_qualifying' };
  const prev = before[session.kind] && w.sessions.find((s) => s.kind === before[session.kind]);
  return !!prev && Date.parse(prev.ends_at) <= now && Date.parse(session.locks_at) > now;
}

/** Short tab names for the questions inside a section. */
export const STEP_LABEL: Record<string, string> = {
  pole: 'Pole', front_row_p2: 'P2', best_team_quali: 'Top team', pole_gap: 'Gap', reaches_q3: 'Q3?', out_in_q1: 'Q1 out', teammate_quali: 'Teammates',
  winner: 'Winner', podium: 'Podium', fastest_lap: 'Fastest lap', pole_wins: 'Pole wins?', winner_grid: 'From where', safety_car: 'Safety car',
  virtual_safety_car: 'VSC', red_flag: 'Red flag', wet_tyres: 'Inters/wets', non_finishers: 'DNFs', first_retirement: 'First out',
  driver_of_the_day: 'Driver of the Day', teammate_race: 'Teammates', top_ten: 'Top 10?', grand_chelem: 'Grand Chelem', sprint_winner_wins_race: 'Sprint double',
};

/** True when the options are drivers (shown with the type-a-name picker). */
export function isDriverList(q: QuestionRow): boolean {
  return q.options.filter((o) => !['nobody', 'none'].includes(o.key)).length >= 8;
}
