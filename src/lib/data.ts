import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { q, rpc } from './api';
import type { Group, PickRow, Profile, QuestionRow, ScoreRow, Season, SeasonPick, SeasonQuestion, Weekend } from './types';
import { standings, type SeasonScoreRow } from './standings';
import { levelFor, sectionXp, totalXp } from './progress';
import { tierFor, type Tier } from '@/components/TierFrame';
import { streakFor } from './social';
import { eventTier, isCrownJewel } from './events';
import { occasionsFor } from './occasions';
import { useAuth } from '@/providers/AuthProvider';
import { enqueue, flush, isOffline, settle, waiting } from './outbox';

// ── Seasons and weekends ──────────────────────────────────────────────────────────────────────
export function useSeasons() {
  return useQuery({ queryKey: ['seasons'], queryFn: () => q<Season[]>(supabase.from('seasons').select('*').order('year')) });
}

/** The season that's on now (or the next one, between seasons). */
export function useCurrentSeason() {
  const seasons = useSeasons();
  const now = Date.now();
  const list = seasons.data ?? [];
  const current = list.find((s) => Date.parse(s.ends_at) > now) ?? list[list.length - 1];
  return { ...seasons, data: current };
}

const bySession = (w: Weekend): Weekend => ({ ...w, sessions: [...(w.sessions ?? [])].sort((a, b) => Date.parse(a.scheduled_start) - Date.parse(b.scheduled_start)) });

export function useWeekends(seasonId: string | undefined) {
  return useQuery({
    queryKey: ['weekends', seasonId],
    enabled: !!seasonId,
    // admins can read drafts too — player screens never show them
    queryFn: async () => (await q<Weekend[]>(supabase.from('weekends').select('*, sessions(*)').eq('season_id', seasonId!).order('round')))
      .filter((w) => w.status !== 'draft' && !w.cancelled)
      .map(bySession),
    refetchInterval: 60_000,
  });
}

export function useWeekend(id: string | undefined) {
  return useQuery({
    queryKey: ['weekend', id],
    enabled: !!id,
    queryFn: async () => bySession(await q<Weekend>(supabase.from('weekends').select('*, sessions(*)').eq('id', id!).single())),
    refetchInterval: 30_000,
  });
}

export function useQuestions(weekendId: string | undefined) {
  return useQuery({
    queryKey: ['questions', weekendId],
    enabled: !!weekendId,
    queryFn: async () => {
      const rows = await q<QuestionRow[]>(supabase.from('questions').select('*, options(*)').eq('weekend_id', weekendId!).order('sort'));
      return rows.map((r) => ({ ...r, options: [...r.options].sort((a, b) => a.sort - b.sort) }));
    },
  });
}

/** driver id → team, for the driver picker (team colour bar + name). */
export function useEntries(weekendId: string | undefined) {
  return useQuery({
    queryKey: ['entries', weekendId],
    enabled: !!weekendId,
    queryFn: async () => {
      const rows = await q<{ driver_id: string; team_id: string; teams: { name: string } | null }[]>(supabase.from('weekend_entries').select('driver_id, team_id, teams(name)').eq('weekend_id', weekendId!));
      return new Map(rows.map((r) => [r.driver_id, { team: r.teams?.name ?? '', teamId: r.team_id }]));
    },
  });
}

// ── Picks ─────────────────────────────────────────────────────────────────────────────────────
export function useMyPicks(weekendId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['picks', weekendId, userId],
    enabled: !!weekendId && !!userId,
    queryFn: () => q<PickRow[]>(supabase.from('picks').select('*').eq('weekend_id', weekendId!).eq('user_id', userId!)),
  });
}

/** Everyone's picks — the database only returns those for sections already in Parc Fermé. */
export function useAllPicks(weekendId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['allPicks', weekendId],
    enabled: !!weekendId && enabled,
    queryFn: () => q<PickRow[]>(supabase.from('picks').select('*').eq('weekend_id', weekendId!)),
  });
}

export interface PickInput { questionId: string; optionId: string; isPush: boolean; slot: number; sessionId: string }

/** Picks show instantly (with a tick) and stay that way; the server's answer replaces them a moment later. */
/** What a pick mutation gives back when it was kept on the device (offline). */
export const QUEUED = { queued: true } as const;

/** Send it; if you're offline, keep it on this device to send when you're back. */
async function sendOrKeep(fn: string, args: Record<string, unknown>, key: string, user: string, label: string) {
  // something older is still waiting: go behind it, then send the lot in order
  if (await waiting(user)) {
    await enqueue({ key, user, fn, args, label });
    await flush(user, (f, a) => rpc(f, a));
    return (await waiting(user, key)) ? QUEUED : null;
  }
  try {
    const r = await rpc(fn, args);
    settle(key);
    return r;
  } catch (e) {
    if (!isOffline(e)) throw e;
    await enqueue({ key, user, fn, args, label });
    return QUEUED;
  }
}

/** The question's wording, from what's loaded (for the offline banner). */
function questionLabel(qc: ReturnType<typeof useQueryClient>, weekendId: string, questionId: string): string {
  const qs = qc.getQueryData<QuestionRow[]>(['questions', weekendId]);
  return qs?.find((x) => x.id === questionId)?.prompt ?? 'A pick';
}

export function useSubmitPick(weekendId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    // runs offline too: sendOrKeep keeps it on the device until you're back
    networkMode: 'always',
    mutationFn: (v: PickInput) => sendOrKeep('submit_pick', { p_question: v.questionId, p_option: v.optionId, p_push: v.isPush, p_slot: v.slot }, `pick:${v.questionId}:${v.slot}`, userId!, questionLabel(qc, weekendId, v.questionId)),
    onMutate: async (v) => {
      const key = ['picks', weekendId, userId];
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PickRow[]>(key);
      qc.setQueryData<PickRow[]>(key, (old = []) => {
        const rest = old
          .filter((p) => !(p.question_id === v.questionId && (p.slot === v.slot || p.option_id === v.optionId)))
          .map((p) => (v.isPush && p.session_id === v.sessionId ? { ...p, is_push: false } : p));
        return [...rest, { user_id: userId!, weekend_id: weekendId, session_id: v.sessionId, question_id: v.questionId, slot: v.slot, option_id: v.optionId, is_push: v.isPush, picked_at: new Date().toISOString() }];
      });
      return { before, key };
    },
    onError: (_e, _v, ctx) => { if (ctx) qc.setQueryData(ctx.key, ctx.before); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['picks', weekendId] });
      qc.invalidateQueries({ queryKey: ['confirmed', weekendId] });
    },
  });
}

export function useClearPick(weekendId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    networkMode: 'always',
    mutationFn: (v: { questionId: string; slot: number | null }) => sendOrKeep('clear_pick', { p_question: v.questionId, p_slot: v.slot }, `pick:${v.questionId}:${v.slot ?? 'all'}`, userId!, questionLabel(qc, weekendId, v.questionId)),
    onMutate: async (v) => {
      const key = ['picks', weekendId, userId];
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<PickRow[]>(key);
      qc.setQueryData<PickRow[]>(key, (old = []) => old.filter((p) => !(p.question_id === v.questionId && (v.slot === null || p.slot === v.slot))));
      return { before, key };
    },
    onError: (_e, _v, ctx) => { if (ctx) qc.setQueryData(ctx.key, ctx.before); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['picks', weekendId] });
      qc.invalidateQueries({ queryKey: ['confirmed', weekendId] });
    },
  });
}

/** The sections of this weekend you've confirmed. */
export function useMyConfirmations(weekendId: string | undefined, sessionIds: string[]) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['confirmed', weekendId, userId],
    enabled: !!weekendId && !!userId && sessionIds.length > 0,
    queryFn: async () => new Set((await q<{ session_id: string }[]>(supabase.from('pick_confirmations').select('session_id').eq('user_id', userId!).in('session_id', sessionIds))).map((r) => r.session_id)),
  });
}

export function useConfirmPicks(weekendId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    networkMode: 'always',
    // goes after any picks still waiting, so it never confirms ahead of them
    mutationFn: (sessionId: string) => sendOrKeep('confirm_picks', { p_session: sessionId }, `confirm:${sessionId}`, userId!, 'Your confirmation'),
    onMutate: (sessionId) => {
      const key = ['confirmed', weekendId, userId];
      qc.setQueryData<Set<string>>(key, (old) => new Set([...(old ?? []), sessionId]));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['confirmed', weekendId] });
      qc.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}

/** The reveal for one section: how a group (or everyone) split. */
export function useSplit(sessionId: string | undefined, league: string, enabled: boolean) {
  return useQuery({
    queryKey: ['split', sessionId, league],
    enabled: !!sessionId && enabled,
    queryFn: () => rpc<{ question_id: string; option_id: string; picks: number }[]>('pick_split', { p_session: sessionId, p_group: league === 'global' ? null : league }),
  });
}

// ── Spoiler Shield (per session: watch qualifying live, the race on delay) ─────────────────────
export function useReveals() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['reveals', userId],
    enabled: !!userId,
    queryFn: async () => new Set((await q<{ session_id: string }[]>(supabase.from('reveals').select('session_id').eq('user_id', userId!))).map((r) => r.session_id)),
  });
}

export function useReveal() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: (sessionId: string) => q(supabase.from('reveals').upsert({ user_id: userId!, session_id: sessionId })),
    onSettled: () => qc.invalidateQueries({ queryKey: ['reveals'] }),
  });
}

// ── Groups and leaderboards ───────────────────────────────────────────────────────────────────
export interface MyGroup extends Group { members: number; isHost: boolean }

export function useMyGroups() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['groups', userId],
    enabled: !!userId,
    queryFn: async () => {
      const ms = await q<{ group_id: string; role: string; groups: Group }[]>(supabase.from('memberships').select('group_id, role, groups(*)').eq('user_id', userId!).is('left_at', null));
      const ids = ms.map((m) => m.group_id);
      const counts = ids.length ? await q<{ group_id: string }[]>(supabase.from('memberships').select('group_id').in('group_id', ids).is('left_at', null)) : [];
      return ms.map((m) => ({ ...m.groups, isHost: m.role === 'owner', members: counts.filter((x) => x.group_id === m.group_id).length })) as MyGroup[];
    },
  });
}

export function useGroup(id: string | undefined) {
  return useQuery({
    queryKey: ['group', id],
    enabled: !!id && id !== 'global',
    queryFn: async () => {
      const group = await q<Group>(supabase.from('groups').select('*').eq('id', id!).single());
      const members = await q<{ user_id: string; role: string; joined_at: string; profiles: Pick<Profile, 'id' | 'display_name' | 'username'> }[]>(
        supabase.from('memberships').select('user_id, role, joined_at, profiles(id, display_name, username)').eq('group_id', id!).is('left_at', null),
      );
      return { group, members };
    },
  });
}

/** Who in a group has picked / confirmed a section (counts only — never what they picked). */
export function useGroupProgress(groupId: string | undefined, sessionId: string | undefined) {
  return useQuery({
    queryKey: ['progress', groupId, sessionId],
    enabled: !!groupId && !!sessionId,
    queryFn: () => rpc<{ user_id: string; picks: number; has_push: boolean; confirmed: boolean }[]>('group_pick_progress', { p_group: groupId, p_session: sessionId }),
  });
}

/** Score rows for one weekend in a league (your per-question breakdown lives here). */
export function useWeekendScores(weekendId: string | undefined, league: string, enabled = true) {
  return useQuery({
    queryKey: ['scores', weekendId, league],
    enabled: !!weekendId && enabled,
    queryFn: () => {
      const base = supabase.from('scores').select('*').eq('weekend_id', weekendId!);
      return q<ScoreRow[]>(league === 'global' ? base.is('group_id', null) : base.eq('group_id', league));
    },
  });
}

/** All your global score rows (for your profile stats). */
export function useMyScores() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-scores', userId],
    enabled: !!userId,
    queryFn: () => q<ScoreRow[]>(supabase.from('scores').select('*').eq('user_id', userId!).is('group_id', null)),
  });
}

/** Anyone's global score rows (for driver profiles: level, badges, head to head). */
export function useScoresOf(userId: string | undefined) {
  return useQuery({
    queryKey: ['scores-of', userId],
    enabled: !!userId,
    queryFn: () => q<ScoreRow[]>(supabase.from('scores').select('*').eq('user_id', userId!).is('group_id', null)),
  });
}

/** Someone's public profile: name, username, showcase. */
export function useDriverProfile(userId: string | undefined) {
  return useQuery({
    queryKey: ['driver', userId],
    enabled: !!userId,
    queryFn: () => q<{ id: string; display_name: string; username: string; showcase: string[] | null; created_at: string; livery: string | null; helmet: string | null; car_number: number | null; tagline: string | null; fav_driver: string | null; card_art: string | null; card_pattern: string | null; card_effect: string | null; card_title: string | null }>(
      supabase.from('profiles').select('id, display_name, username, showcase, created_at, livery, helmet, car_number, tagline, fav_driver, card_art, card_pattern, card_effect, card_title').eq('id', userId!).single(),
    ),
  });
}

/**
 * Score rows you're allowed to see without spoilers: with Spoiler Shield on, a section counts only
 * once you've revealed it (otherwise someone's XP jumping would give the result away).
 */
export function useSpoilerSafe(rows: ScoreRow[] | undefined): ScoreRow[] {
  const { profile } = useAuth();
  const reveals = useReveals();
  const shield = profile?.spoiler_free !== false;
  const seen = reveals.data ?? new Set<string>();
  return (rows ?? []).filter((r) => !shield || seen.has(r.session_id));
}

/** Everyone's global rows for the settled Crown Jewel weekends (shared by every card on screen). */
export function useCrownJewelRows() {
  const weekends = useQuery({
    queryKey: ['crown-jewels'],
    staleTime: 10 * 60_000,
    queryFn: async () => (await q<{ id: string; name: string }[]>(supabase.from('weekends').select('id, name').eq('status', 'settled'))).filter((w) => isCrownJewel(w.name)),
  });
  const ids = (weekends.data ?? []).map((w) => w.id);
  const rows = useQuery({
    queryKey: ['crown-jewel-rows', ids.join(',')],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: () => q<ScoreRow[]>(supabase.from('scores').select('session_id, weekend_id, group_id, user_id, points, correct, bold_correct, exact_podiums, first_pick_at, breakdown').is('group_id', null).in('weekend_id', ids)),
  });
  const safe = useSpoilerSafe(rows.data);
  const names = useMemo(() => new Map((weekends.data ?? []).map((w) => [w.id, w.name])), [weekends.data]);
  return { rows: safe, names, ready: weekends.isSuccess && (ids.length === 0 || rows.isSuccess) };
}

/** Someone's best Crown Jewel tier (0–4), and whether it's finished loading. */
export function useEventTierState(userId: string | undefined): { tier: number; occasions: { key: string; tier: string }[]; ready: boolean } {
  const { rows, names, ready } = useCrownJewelRows();
  const tier = useMemo(() => (userId ? eventTier(userId, rows.map((r) => ({ event: r.weekend_id, user_id: r.user_id, points: r.points }))) : 0), [userId, rows]);
  // limited items: Monaco and the finale are Crown Jewels, so their rows are already here
  const occasions = useMemo(() => (userId ? occasionsFor(userId, rows.map((r) => ({ event: r.weekend_id, user_id: r.user_id })), names) : []), [userId, rows, names]);
  return { tier, occasions, ready };
}
export const useOccasions = (userId: string | undefined) => useEventTierState(userId).occasions;
export const useEventTier = (userId: string | undefined) => useEventTierState(userId).tier;

// ── Season picks ──────────────────────────────────────────────────────────────────────────────
export function useSeasonQuestions(seasonId: string | undefined) {
  return useQuery({
    queryKey: ['season-questions', seasonId],
    enabled: !!seasonId,
    queryFn: async () => (await q<SeasonQuestion[]>(supabase.from('season_questions').select('*, options:season_options(*)').eq('season_id', seasonId!).order('sort')))
      .map((r) => ({ ...r, options: [...r.options].sort((a, b) => a.sort - b.sort) })),
  });
}

export function useMySeasonPicks(seasonId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['season-picks', seasonId, userId],
    enabled: !!seasonId && !!userId,
    queryFn: () => q<SeasonPick[]>(supabase.from('season_picks').select('*').eq('season_id', seasonId!).eq('user_id', userId!)),
  });
}

export function useSubmitSeasonPick(seasonId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { questionId: string; optionId: string }) => rpc('submit_season_pick', { p_question: v.questionId, p_option: v.optionId }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['season-picks', seasonId] }),
  });
}

export function useSeasonSplit(questionId: string | undefined, league: string, enabled: boolean) {
  return useQuery({
    queryKey: ['season-split', questionId, league],
    enabled: !!questionId && enabled,
    queryFn: () => rpc<{ option_id: string; picks: number }[]>('season_pick_split', { p_question: questionId, p_group: league === 'global' ? null : league }),
  });
}

/**
 * The table for a league (a group, or everyone): the season, or one weekend. Worked out on the
 * device so Spoiler Shield can leave out sessions you haven't revealed.
 */
export function useStandings(seasonId: string | undefined, weekendId: string | null, league: string) {
  const { profile } = useAuth();
  const weekends = useWeekends(seasonId);
  const reveals = useReveals();
  const ids = weekendId ? [weekendId] : (weekends.data ?? []).map((w) => w.id);
  const rows = useQuery({
    queryKey: ['league-scores', league, ids.join(',')],
    enabled: ids.length > 0,
    queryFn: async () => {
      const base = supabase.from('scores').select('*').in('weekend_id', ids);
      return q<ScoreRow[]>(league === 'global' ? base.is('group_id', null) : base.eq('group_id', league));
    },
  });
  const seasonRows = useQuery({
    queryKey: ['season-scores', seasonId, league],
    enabled: !!seasonId && !weekendId,
    queryFn: async () => {
      const base = supabase.from('season_scores').select('user_id, points, correct, bold_correct, first_pick_at').eq('season_id', seasonId!);
      return q<SeasonScoreRow[]>(league === 'global' ? base.is('group_id', null) : base.eq('group_id', league));
    },
  });
  const userIds = [...new Set([...(rows.data ?? []), ...(seasonRows.data ?? [])].map((r) => r.user_id))];
  const names = useQuery({
    queryKey: ['names', userIds.sort().join(',')],
    enabled: userIds.length > 0,
    queryFn: async () => new Map((await q<Pick<Profile, 'id' | 'display_name' | 'username'>[]>(supabase.from('profiles').select('id, display_name, username').in('id', userIds))).map((p) => [p.id, p])),
  });
  const spoilerFree = profile?.spoiler_free !== false;
  const hidden = new Set(
    spoilerFree ? (weekends.data ?? []).flatMap((w) => w.sessions).filter((s) => s.status === 'settled' && !reveals.data?.has(s.id)).map((s) => s.id) : [],
  );
  const data = standings(rows.data ?? [], hidden, names.data ?? new Map(), seasonRows.data ?? []);
  return { data, hiddenSessions: hidden.size, isLoading: rows.isLoading || weekends.isLoading, isError: rows.isError, error: rows.error };
}

/** Every weekend of a season, including ones whose card isn't out yet (dates only). */
export function useCalendar(seasonId: string | undefined) {
  return useQuery({
    queryKey: ['calendar', seasonId],
    enabled: !!seasonId,
    queryFn: async () => (await q<Weekend[]>(supabase.from('weekends').select('*, sessions(*)').eq('season_id', seasonId!).order('round')))
      .filter((w) => !w.cancelled)
      .map((w) => ({ ...w, sessions: [...(w.sessions ?? [])].sort((a, b) => Date.parse(a.scheduled_start) - Date.parse(b.scheduled_start)) })),
  });
}

/** The season after the current one, once it exists (its calendar and season picks). */
export function useNextSeason() {
  const seasons = useSeasons();
  const now = Date.now();
  const list = seasons.data ?? [];
  const i = list.findIndex((s) => Date.parse(s.ends_at) > now);
  return { ...seasons, data: i >= 0 ? list[i + 1] : undefined };
}

// ── Social: streaks, rivals, season awards ────────────────────────────────────────────────────
/**
 * Every finished weekend in order (oldest first, across seasons), leaving out any you haven't
 * fully revealed yet with Spoiler Shield on — so a streak never gives a result away.
 */
export function useSettledWeekends() {
  const { profile } = useAuth();
  const reveals = useReveals();
  const list = useQuery({
    queryKey: ['settled-weekends'],
    queryFn: async () => (await q<{ id: string; round: number; status: string; seasons: { year: number }; sessions: { id: string; status: string }[] }[]>(
      supabase.from('weekends').select('id, round, status, seasons(year), sessions(id, status)').eq('status', 'settled'),
    )).sort((a, b) => (a.seasons?.year ?? 0) - (b.seasons?.year ?? 0) || a.round - b.round),
  });
  const shield = profile?.spoiler_free !== false;
  const seen = reveals.data ?? new Set<string>();
  return (list.data ?? []).filter((w) => !shield || w.sessions.every((s) => s.status !== 'settled' || seen.has(s.id))).map((w) => w.id);
}

/** Everyone in your groups (for picking your group rival). */
export function useGroupMates() {
  const groups = useMyGroups();
  const ids = (groups.data ?? []).map((g) => g.id);
  return useQuery({
    queryKey: ['group-mates', ids.join(',')],
    enabled: ids.length > 0,
    queryFn: async () => [...new Set((await q<{ user_id: string }[]>(supabase.from('memberships').select('user_id').in('group_id', ids).is('left_at', null))).map((m) => m.user_id))],
  });
}

/** A group's score rows for one season's weekends (for the season awards). */
export function useGroupSeasonRows(groupId: string | undefined, weekendIds: string[]) {
  return useQuery({
    queryKey: ['group-season-rows', groupId, weekendIds.join(',')],
    enabled: !!groupId && weekendIds.length > 0,
    queryFn: () => q<ScoreRow[]>(supabase.from('scores').select('*').eq('group_id', groupId!).in('weekend_id', weekendIds)),
  });
}

/** Anyone's career, spoiler-safe: their score rows, level, and weekends-in-a-row streak. */
export function useCareer(userId: string | undefined) {
  const scores = useScoresOf(userId);
  const rows = useSpoilerSafe(scores.data);
  const settled = useSettledWeekends();
  return { rows, info: levelFor(totalXp(rows)), streak: streakFor(rows, settled), isLoading: scores.isLoading };
}

/** Every driver (for picking the one you back on your card). */
export function useAllDrivers() {
  return useQuery({ queryKey: ['all-drivers'], staleTime: 3_600_000, queryFn: () => q<{ id: string; name: string; number: number | null }[]>(supabase.from('drivers').select('id, name, number').order('name')) });
}

// ── Friends ───────────────────────────────────────────────────────────────────────────────────
export interface Friendships { friends: string[]; incoming: string[]; outgoing: string[] }

/** Your friends, requests waiting for you, and requests you've sent. */
export function useFriendships() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['friendships', userId],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<Friendships> => {
      const rows = await q<{ user_a: string; user_b: string; requested_by: string; status: string }[]>(supabase.from('friendships').select('user_a, user_b, requested_by, status'));
      const other = (r: { user_a: string; user_b: string }) => (r.user_a === userId ? r.user_b : r.user_a);
      return {
        friends: rows.filter((r) => r.status === 'accepted').map(other),
        incoming: rows.filter((r) => r.status === 'pending' && r.requested_by !== userId).map(other),
        outgoing: rows.filter((r) => r.status === 'pending' && r.requested_by === userId).map(other),
      };
    },
  });
}

export function useFriendAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { action: 'request' | 'accept' | 'decline' | 'remove'; user: string }) =>
      v.action === 'request' ? rpc('friend_request', { p_user: v.user })
        : v.action === 'remove' ? rpc('friend_remove', { p_user: v.user })
        : rpc('friend_respond', { p_user: v.user, p_accept: v.action === 'accept' }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['friendships'] }),
  });
}

/** Names for a list of players. */
export function useNames(ids: string[]) {
  const key = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['names-of', key],
    enabled: ids.length > 0,
    queryFn: () => q<{ id: string; display_name: string; username: string; livery: string | null; helmet: string | null }[]>(
      supabase.from('profiles').select('id, display_name, username, livery, helmet').in('id', ids),
    ),
  });
}

/** Find someone to add, by username or name. */
export function useFindDrivers(term: string) {
  const { userId } = useAuth();
  const t = term.trim().replace(/[^\p{L}\p{N} .'_-]/gu, '').slice(0, 30);
  return useQuery({
    queryKey: ['find-drivers', t],
    enabled: t.length >= 2,
    queryFn: () => q<{ id: string; display_name: string; username: string }[]>(
      supabase.from('profiles').select('id, display_name, username').or(`username.ilike.%${t}%,display_name.ilike.%${t}%`).neq('id', userId!).limit(8),
    ),
  });
}

/** Each person's card tier (from their XP), for the gems and rings in tables and lists. */
export function useTiers(ids: string[]) {
  const key = [...new Set(ids)].sort().join(',');
  const res = useQuery({
    queryKey: ['tiers-of', key],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const rows = await q<Pick<ScoreRow, 'user_id' | 'points' | 'exact_podiums' | 'breakdown'>[]>(
        supabase.from('scores').select('user_id, points, exact_podiums, breakdown').is('group_id', null).in('user_id', key.split(',')).range(0, 49999),
      );
      const xp = new Map<string, number>();
      for (const r of rows) xp.set(r.user_id, (xp.get(r.user_id) ?? 0) + sectionXp(r));
      return new Map([...xp].map(([u, x]) => { const l = levelFor(x); return [u, tierFor(l.level, l.legendLaps)] as const; }));
    },
  });
  return res.data ?? new Map<string, Tier>();
}
