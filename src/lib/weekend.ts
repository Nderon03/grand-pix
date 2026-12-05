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
  // live calls are made while it's on, not before: they're not part of getting your picks in
  const qs = questions.filter((q) => q.session_id === sessionId && q.status !== 'void' && q.live_length_min == null);
  // counted in questions (the podium is one question, even though it takes three drivers)
  const needed = qs.length;
  const made = qs.filter((q) => picks.filter((p) => p.question_id === q.id).length >= q.picks_allowed).length;
  const push = picks.find((p) => p.session_id === sessionId && p.is_push);
  return { needed, made, done: needed > 0 && made >= needed, push };
}

/**
 * Results go out about 30 minutes after a session as PROVISIONAL and are FINAL 3 hours after it
 * (stewards hand out most penalties by then; a later official change still rescores, for 7 days).
 */
export const FINAL_AFTER_MS = 3 * 3_600_000;
export const resultsFinal = (s: Pick<SessionRow, 'ends_at'>, now: number) => now >= Date.parse(s.ends_at) + FINAL_AFTER_MS;
export const finalAt = (s: Pick<SessionRow, 'ends_at'>) => new Date(Date.parse(s.ends_at) + FINAL_AFTER_MS).toISOString();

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
  pole: 'Pole', front_row_p2: 'P2', best_team_quali: 'Top team', pole_gap: 'Gap', reaches_q3: 'Q3?', reaches_q2: 'Q2?', out_in_q1: 'Q1 out', teammate_quali: 'Teammates',
  winner: 'Winner', podium: 'Podium', fastest_lap: 'Fastest lap', pole_wins: 'Pole wins?', winner_grid: 'From where', safety_car: 'Safety car', neutralisation: 'SC / VSC',
  virtual_safety_car: 'VSC', red_flag: 'Red flag', wet_tyres: 'Inters/wets', non_finishers: 'DNFs', first_retirement: 'First out',
  driver_of_the_day: 'Driver of the Day', teammate_race: 'Teammates', top_ten: 'Top 10?', grand_chelem: 'Grand Chelem', sprint_winner_wins_race: 'Sprint double',
};

/** True when the options are drivers (shown with the type-a-name picker). */
export function isDriverList(q: QuestionRow): boolean {
  return q.options.filter((o) => !['nobody', 'none'].includes(o.key)).length >= 8;
}

export type SectorState = 'push' | 'confirmed' | 'started' | 'empty' | 'locked' | 'settled';

/** How a section shows on the lap bar: purple = confirmed with a Push Lap, green = confirmed… */
export function sectorState(session: SessionRow, questions: QuestionRow[], picks: PickRow[], confirmed: Set<string>, now: number): SectorState {
  if (session.status === 'settled') return 'settled';
  if (Date.parse(session.locks_at) <= now) return 'locked';
  const p = sectionProgress(questions, picks, session.id);
  if (confirmed.has(session.id)) return p.push ? 'push' : 'confirmed';
  return p.made > 0 ? 'started' : 'empty';
}

export const SECTION_SHORT: Record<Section, string> = { sprint_qualifying: 'SQ', sprint: 'SPR', qualifying: 'Q', race: 'R' };

export interface RCMessage { time: string; text: string; tone?: 'info' | 'caution' | 'good' | 'push' }
const hhmm = (ms: number) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/**
 * Race Control messages for the home screen — status only, never a result, so they're safe with
 * Spoiler Shield on. Most urgent first.
 */
export function raceControlMessages(input: {
  weekend?: Weekend; questions: QuestionRow[]; picks: PickRow[]; confirmed: Set<string>; friendsReady: number; groupName?: string;
  seasonOpen?: { locksAt: string; left: number }; resultsIn: number; now: number;
}): RCMessage[] {
  const { weekend, now } = input;
  const out: RCMessage[] = [];
  const t = hhmm(now);
  if (weekend) {
    const next = nextLock(weekend, now);
    if (next) {
      const p = sectionProgress(input.questions, input.picks, next.id);
      const hours = (Date.parse(next.locks_at) - now) / 3_600_000;
      const name = sectionLabel(next.kind).toUpperCase();
      if (!input.confirmed.has(next.id) && hours < 3) out.push({ time: t, text: `${name}: PARC FERMÉ IN ${Math.max(1, Math.round(hours * 60))} MIN: ${p.needed - p.made} PICKS TO GO`, tone: 'caution' });
      else if (!p.made) out.push({ time: t, text: `${name} CARD IS OPEN`, tone: 'info' });
      else if (!input.confirmed.has(next.id)) out.push({ time: t, text: `${name}: ${p.made}/${p.needed} PICKED · CONFIRM TO GO GREEN`, tone: 'caution' });
      else out.push({ time: t, text: `${name}: PICKS CONFIRMED${p.push ? ' · PUSH LAP SET' : ''}`, tone: p.push ? 'push' : 'good' });
      if (gridIsSet(weekend, next, now)) out.push({ time: t, text: `THE GRID IS SET · ${name} PICKS OPEN UNTIL LIGHTS OUT`, tone: 'info' });
    }
  }
  if (input.friendsReady > 0 && input.groupName) out.push({ time: t, text: `${input.friendsReady} IN ${input.groupName.toUpperCase()} ON THE GRID`, tone: 'info' });
  if (input.seasonOpen && input.seasonOpen.left > 0) {
    const days = Math.max(0, Math.round((Date.parse(input.seasonOpen.locksAt) - now) / 86_400_000));
    out.push({ time: t, text: `SEASON PICKS CLOSE IN ${days ? `${days} DAYS` : 'UNDER A DAY'} - ${input.seasonOpen.left} LEFT`, tone: 'caution' });
  }
  if (input.resultsIn > 0) out.push({ time: t, text: `RESULTS CONFIRMED FOR ${input.resultsIn} SESSION${input.resultsIn > 1 ? 'S' : ''} · TAP TO REVEAL`, tone: 'good' });
  return out;
}

/** A live call's window: when it opens and closes (null for an ordinary question). */
export function liveWindow(q: Pick<QuestionRow, 'live_offset_min' | 'live_length_min'>, session: Pick<SessionRow, 'scheduled_start'> & { moved_start?: string | null }): { opens: number; closes: number } | null {
  if (q.live_length_min == null) return null;
  const start = Date.parse(session.moved_start ?? session.scheduled_start);
  const opens = start + (q.live_offset_min ?? 0) * 60_000;
  return { opens, closes: opens + q.live_length_min * 60_000 };
}
