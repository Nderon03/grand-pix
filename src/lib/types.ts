import type { Section } from '@game/types.ts';

/** What the app may read from profiles (push details are private — see migration 20270101000012). */
export const PROFILE_COLUMNS = 'id, display_name, username, name_set, is_admin, spoiler_free, created_at, showcase, livery, helmet, car_number, tagline, fav_driver, card_art, card_pattern, card_effect, card_title';
export interface Profile { id: string; display_name: string; username: string; is_admin: boolean; spoiler_free: boolean; push_token?: string | null; name_set: boolean; showcase: string[];
  livery: string | null; helmet: string | null; car_number: number | null; tagline: string | null; fav_driver: string | null;
  card_art?: string | null; card_pattern?: string | null; card_effect?: string | null; card_title?: string | null }
export interface Season { id: string; year: number; name: string; starts_at: string; ends_at: string }
export interface SessionRow {
  id: string; weekend_id: string; kind: Section; scheduled_start: string; moved_start: string | null; locked_early_at: string | null;
  locks_at: string; ends_at: string; status: 'open' | 'settled'; cancelled: boolean; settled_at: string | null;
}
export interface Weekend {
  id: string; season_id: string; round: number; name: string; sprint: boolean; status: 'draft' | 'published' | 'settled';
  cancelled: boolean; sessions: SessionRow[]; circuit?: string | null;
  /** demo only: results made up by "Simulate the weekend" */
  simulated?: boolean;
}
export interface OptionRow { id: string; question_id: string; key: string; label: string; points: number; push_penalty: number; sort: number }
export interface QuestionRow {
  id: string; weekend_id: string; session_id: string; scored_session_id: string; key: string; kind: string; prompt: string; sort: number;
  pushable: boolean; admin_confirm_only: boolean; multi_correct: boolean; picks_allowed: number; ordered: boolean; order_bonus: number;
  /** podium: extra points for each driver in exactly the right place (0 on older cards) */
  slot_bonus?: number;
  about: string[]; is_weekend: boolean; status: 'open' | 'settled' | 'void'; correct_option_ids: string[]; void_option_ids: string[];
  void_reason: string | null; options: OptionRow[];
  /** a live call: picked from this many minutes after the session starts, for this long */
  live_offset_min?: number | null; live_length_min?: number | null;
}
export interface PickRow { user_id: string; question_id: string; slot: number; option_id: string; weekend_id: string; session_id: string; is_push: boolean; picked_at: string }
export interface Group { id: string; name: string; invite_code: string; created_by: string; created_at: string }
export interface Breakdown { questionId: string; optionId: string; slot?: number | null; correct: boolean; isPush: boolean; void: boolean; share: number; points: number; boldMultiplier?: number; slotBonus?: number }
export interface ScoreRow {
  session_id: string; weekend_id: string; group_id: string | null; user_id: string; points: number; correct: number; bold_correct: number;
  exact_podiums: number; first_pick_at: string; breakdown: Breakdown[];
}
export interface LeaderRow { user_id: string; display_name: string; username: string; points: number; correct: number; bold_correct: number; exact_podiums: number; weekends: number }

export interface SeasonOption { id: string; question_id: string; key: string; label: string; points: number; sort: number }
export interface SeasonQuestion {
  id: string; season_id: string; key: string; kind: string; prompt: string; sort: number; opens_at: string; locks_at: string;
  status: 'open' | 'settled' | 'void'; correct_option_ids: string[]; options: SeasonOption[];
}
export interface SeasonPick { user_id: string; question_id: string; option_id: string; picked_at: string }
