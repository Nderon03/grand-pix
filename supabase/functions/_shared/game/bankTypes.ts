/** OUTSIDE LINE bank types, shared by the app, the bank and the server-side checker. */
export type EntityKind = 'driver' | 'team' | 'circuit';
/** `jolpica`: the id the history database uses (circuits; drivers and teams are matched by name). */
export interface Entity { id: string; kind: EntityKind; name: string; fame: number; aliases?: string[]; jolpica?: string }

/**
 * How to work a question's answers out from the Jolpica history database — the second source.
 * A question only runs when these computed answers and the hand-checked list agree exactly
 * (see verify.ts). Years are inclusive; `to` caps a question so it never goes stale.
 */
export type Check =
  | { t: 'champions'; nationality?: string; team?: string; minTitles?: number }
  | { t: 'constructor_champions'; from?: number; to?: number }
  | { t: 'season_winners'; season: number }
  | { t: 'gp_winners'; circuit: string; from: number; to: number; by: 'driver' | 'team' }
  | { t: 'team_race_winners'; team: string; from?: number; to?: number }
  | { t: 'nationality_winners'; nationality: string; to?: number }
  | { t: 'driver_teams'; driver: string; to?: number }
  | { t: 'calendar'; season: number };

export interface BankQuestion {
  key: string; difficulty: 'easy' | 'medium' | 'hard'; category: string; kind: EntityKind; prompt: string; answers: string[];
  check: Check;
  /** right answers the history database doesn't have yet (a title clinched before the season ends) */
  pending?: string[];
}

