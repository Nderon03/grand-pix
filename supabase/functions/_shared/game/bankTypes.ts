/** OUTSIDE LINE bank types, shared by the app, the bank and the server-side checker. */
export type EntityKind = 'driver' | 'team' | 'circuit';
/** `jolpica`: the id the history database uses (circuits; drivers and teams are matched by name). */
export interface Entity { id: string; kind: EntityKind; name: string; fame: number; aliases?: string[]; jolpica?: string }

/**
 * How to work a question's answers out from the Jolpica history database — the second source.
 * A question only runs when these computed answers and the hand-checked list agree exactly
 * (see verify.ts). Years are inclusive; `to` caps a question so it never goes stale.
 */
/**
 * A team, as the history database's constructor id(s). Classic teams are split by engine there
 * ("lotus-climax", "lotus-ford", "brabham-repco"…): an id also covers every `id-…` variant, so
 * 'brabham' means every Brabham. Pass several ids for a team that changed id (['team_lotus', 'lotus']).
 */
export type Team = string | string[];

/** A season: a year, or 'current' — the season being raced now (kept up to date after every race). */
export type Season = number | 'current';

export type Check =
  | { t: 'champions'; nationality?: string; team?: Team; minTitles?: number; maxTitles?: number; from?: number; to?: number }
  | { t: 'constructor_champions'; from?: number; to?: number }
  | { t: 'season_winners'; season: Season }
  | { t: 'gp_winners'; circuit: string; from: number; to: number; by: 'driver' | 'team' }
  | { t: 'team_race_winners'; team: Team; from?: number; to?: number }
  | { t: 'nationality_winners'; nationality: string; to?: number }
  | { t: 'driver_teams'; driver: string; to?: number }
  | { t: 'calendar'; season: Season }
  // ── added with the big bank ──
  /** finished on the podium in a season */
  | { t: 'season_podiums'; season: Season }
  /** started a race of a season from pole (first on the grid) */
  | { t: 'season_poles'; season: Season }
  /** podium finishers at a circuit, between two years */
  | { t: 'gp_podiums'; circuit: string; from: number; to: number }
  /** started from pole at a circuit, between two years */
  | { t: 'gp_poles'; circuit: string; from: number; to: number }
  /** scored a podium for a team */
  | { t: 'team_podiums'; team: Team; from?: number; to: number }
  /** raced for a team, between two years */
  | { t: 'team_drivers'; team: string; from: number; to: number }
  /** was a driver's teammate (raced for the same team in the same season) */
  | { t: 'teammates'; driver: string; to: number }
  /** raced for both of two teams */
  | { t: 'both_teams'; teams: [Team, Team] }
  /** career totals: wins, podiums or poles (starts from first on the grid), optionally never a champion */
  | { t: 'career'; stat: 'wins' | 'podiums' | 'poles'; min: number; max?: number; nationality?: string; noTitle?: boolean; noWin?: boolean; to: number }
  /** drivers whose first win came between two years */
  | { t: 'first_win'; from: number; to: number }
  /** finished second in the Drivers' Championship */
  | { t: 'runner_up'; from: number; to: number }
  /** teams that won at least one race between two years */
  | { t: 'winning_teams'; from: number; to: number };

export interface BankQuestion {
  key: string; difficulty: 'easy' | 'medium' | 'hard'; category: string; kind: EntityKind; prompt: string; answers: string[];
  check: Check;
  /** right answers the history database doesn't have yet (a title clinched before the season ends) */
  pending?: string[];
}

