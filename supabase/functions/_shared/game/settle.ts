/**
 * Settling a Weekend Card section, as pure functions:
 *   each source's timing data → reports → each question's answer → scores for every league.
 * The Edge Function only loads data and writes the output. Nothing is published until EVERY
 * question in the section is settled or void and the short cool-down after the session has passed (30 minutes; provisional until 3 hours).
 */
import { resolveQuestion, type ResultReport } from './consensus.ts';
import { canSettle } from './lock.ts';
import { absentDriverOptions, answerFor, type WeekendData } from './rules.ts';
import { scoreCard, type Member, type ScoringPick, type UserScore } from './scoring.ts';
import type { QuestionDef } from './types.ts';

/** A question as stored: its definition plus database ids for it and its options. */
export interface StoredQuestion {
  id: string;
  def: QuestionDef;
  /** option key → option id */
  optionIds: Record<string, string>;
  locksAt: string;
  /** already voided by an admin or a card change */
  voided?: boolean;
}

/** Turn one source's data into a report per question (null answers go to the admin queue). */
export function reportsFromSource(
  source: string,
  questions: StoredQuestion[],
  data: WeekendData,
  teamOf: (driverId: string) => string | undefined,
  createdAt: string,
): ResultReport[] {
  return questions.map((q) => {
    const a = answerFor(q.def, data, teamOf);
    const answer = a === null || a === 'void' ? a : a.map((key) => q.optionIds[key] ?? `?${key}`);
    return { questionId: q.id, source, answer, createdAt };
  });
}

export interface QuestionOutcome {
  id: string;
  key: string;
  state: 'settled' | 'void' | 'waiting' | 'manual';
  correctOptionIds: string[];
  voidOptionIds: string[];
  reason?: string;
  suggestion?: unknown;
}

export interface SettleInput {
  questions: StoredQuestion[];
  reports: ResultReport[];
  /** the best data we have for spotting drivers who weren't in a session */
  data: WeekendData;
  entryList: string[];
  picks: ScoringPick[];
  groups: { groupId: string; members: Member[] }[];
  /** when the session(s) these questions depend on ended */
  endsAt: string;
  now: Date;
  force?: boolean;
}

export interface SettleOutput {
  outcomes: QuestionOutcome[];
  complete: boolean;
  /** why it can't be published yet */
  blocked: string | null;
  scores: (UserScore & { groupId: string | null })[];
}

export function settleSection(input: SettleInput): SettleOutput {
  const outcomes: QuestionOutcome[] = input.questions.map((q) => {
    const base = { id: q.id, key: q.def.key, voidOptionIds: [] as string[] };
    if (q.voided) return { ...base, state: 'void', correctOptionIds: [], reason: 'Voided' };
    const res = resolveQuestion(
      {
        id: q.id,
        optionIds: Object.values(q.optionIds),
        adminConfirmOnly: q.def.adminConfirmOnly,
        multiCorrect: q.def.multiCorrect,
        ordered: q.def.ordered,
        minSources: q.def.minSources,
      },
      input.reports,
    );
    if (res.state === 'settled') {
      const voidOptionIds = absentDriverOptions(q.def, input.data, input.entryList).map((k) => q.optionIds[k]).filter(Boolean);
      return { ...base, voidOptionIds, state: 'settled', correctOptionIds: res.correctOptionIds };
    }
    if (res.state === 'void') return { ...base, state: 'void', correctOptionIds: [] };
    return { ...base, state: res.state, correctOptionIds: [], reason: res.reason, suggestion: 'suggestion' in res ? res.suggestion : undefined };
  });

  const open = outcomes.filter((o) => o.state === 'waiting' || o.state === 'manual');
  let blocked: string | null = null;
  if (open.length) blocked = `${open.length} question${open.length === 1 ? '' : 's'} not settled yet`;
  else if (!canSettle(input.endsAt, input.now, input.force)) blocked = 'Cool-down: results go out 30 minutes after the session';
  if (blocked) return { outcomes, complete: false, blocked, scores: [] };

  const byId = new Map(outcomes.map((o) => [o.id, o]));
  const scoring = input.questions.map((q) => {
    const o = byId.get(q.id)!;
    return {
      id: q.id,
      section: q.def.section,
      status: o.state as 'settled' | 'void',
      correctOptionIds: o.correctOptionIds,
      options: q.def.options.map((opt) => ({ id: q.optionIds[opt.key], points: opt.points, pushPenalty: opt.pushPenalty })),
      pushable: q.def.pushable,
      locksAt: q.locksAt,
      picks: q.def.picks,
      ordered: q.def.ordered,
      orderBonus: q.def.orderBonus,
      slotBonus: q.def.slotBonus,
      voidOptionIds: o.voidOptionIds,
    };
  });

  const scores: SettleOutput['scores'] = [
    ...scoreCard({ questions: scoring, allPicks: input.picks, members: null }).map((s) => ({ ...s, groupId: null })),
    ...input.groups.flatMap((g) => scoreCard({ questions: scoring, allPicks: input.picks, members: g.members }).map((s) => ({ ...s, groupId: g.groupId }))),
  ];
  return { outcomes, complete: true, blocked: null, scores };
}
