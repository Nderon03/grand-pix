/**
 * Shared game types. This folder is plain TypeScript with no dependencies, so the exact same code
 * runs in the app, in the Jest tests and in the Supabase Edge Functions (Deno). Imports between
 * these files use explicit `.ts` extensions because Deno requires them.
 */

/** A session we ask questions about. Practice sessions are never used. */
export type SessionKind = 'sprint_qualifying' | 'sprint' | 'qualifying' | 'race';

/**
 * A section of the Weekend Card. Each section locks (Parc Fermé) at the start of its session and
 * has its own Push Lap. Weekend questions live in the first section of the weekend.
 */
export type Section = SessionKind;

/** Order the sections run in on a sprint weekend (a normal weekend just has the last two). */
export const SECTION_ORDER: Section[] = ['sprint_qualifying', 'sprint', 'qualifying', 'race'];

export const SECTION_LABEL: Record<Section, string> = {
  sprint_qualifying: 'Sprint Qualifying',
  sprint: 'Sprint',
  qualifying: 'Qualifying',
  race: 'Race',
};

export interface Driver {
  /** stable id, e.g. "max_verstappen" (the same id the results sources use) */
  id: string;
  name: string;
  teamId: string;
}

export interface Team {
  id: string;
  name: string;
}

export interface OptionDef {
  /** stable key inside the question: a driver id, a team id, "yes", "no", a band key, "none"… */
  key: string;
  label: string;
  /** points for a correct pick before multipliers */
  points: number;
  /** points lost when this option is the Push Lap and it's wrong (at least PUSH_MIN_PENALTY) */
  pushPenalty: number;
}

export type QuestionKind =
  // qualifying / sprint qualifying
  | 'pole'
  | 'front_row_p2'
  | 'best_team_quali'
  | 'pole_gap'
  | 'reaches_q3'
  | 'reaches_q2'
  | 'neutralisation'
  | 'out_in_q1'
  | 'teammate_quali'
  // race / sprint
  | 'winner'
  | 'podium'
  | 'fastest_lap'
  | 'pole_wins'
  | 'winner_grid'
  | 'safety_car'
  | 'virtual_safety_car'
  | 'red_flag'
  | 'wet_tyres'
  | 'non_finishers'
  | 'first_retirement'
  | 'driver_of_the_day'
  | 'teammate_race'
  | 'top_ten'
  | 'biggest_climber'
  // live: picked during the race, in a short window after the start
  | 'leader_at_lap'
  // weekend
  | 'grand_chelem'
  | 'sprint_winner_wins_race'
  // pre-season (made once, can't be changed)
  | 'season_wdc'
  | 'season_wcc'
  | 'season_winners'
  | 'season_first_win';

export interface QuestionDef {
  key: string;
  section: Section;
  kind: QuestionKind;
  prompt: string;
  options: OptionDef[];
  /** can carry the Push Lap */
  pushable: boolean;
  /** never settles automatically; an admin confirms it with the evidence shown */
  adminConfirmOnly: boolean;
  /** independent sources that must agree before it settles automatically */
  minSources: 1 | 2;
  /** several options can be right at once ("Which of these is out in Q1?") */
  multiCorrect?: boolean;
  /** how many options a player picks (podium = 3). Default 1 */
  picks?: number;
  /** the picks are in order (P1, P2, P3) and the exact order earns `orderBonus` */
  ordered?: boolean;
  orderBonus?: number;
  /** extra points for each pick in exactly the right place (podium: P1 as P1) */
  slotBonus?: number;
  /** a live call: open from `offsetMin` after the session starts, for `lengthMin` minutes */
  live?: { offsetMin: number; lengthMin: number };
  /** the drivers the question is about (teammate battles, "will X reach Q3") */
  about?: string[];
  /** part of the weekend set (shown first, locks with the first section) */
  weekend?: boolean;
  /**
   * The section it's settled and scored with, when that's not the one it locks with. Weekend
   * questions lock with the first section but need the race result, so they're scored with the race.
   */
  scoredWith?: Section;
}

/** A wrong Push Lap always costs at least this much. */
export const PUSH_MIN_PENALTY = 5;
