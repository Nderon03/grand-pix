/** The weekly battle on the home screen: data for BattleCard. Spoiler Shield applies to their points too. */
import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { q, rpc } from '@/lib/api';
import { useFriendships, useNames, useReveals } from '@/lib/data';
import { battleBoard, opponentIn, weekEnds, weekOf, type Battle } from '@/lib/battles';
import { countdown } from '@/lib/format';
import type { ScoreRow } from '@/lib/types';
import { useAuth } from '@/providers/AuthProvider';
import { BattleCard } from './BattleCard';
import { peek } from './CardPeek';

export function Battles() {
  const { userId, profile } = useAuth();
  const qc = useQueryClient();
  const friends = useFriendships();
  const reveals = useReveals();
  const battles = useQuery({
    queryKey: ['battles', userId],
    enabled: !!userId,
    queryFn: () => q<Battle[]>(supabase.from('battles').select('week, user_a, user_b, started_by').order('week')),
  });
  // which week each race weekend is in (by its first session)
  const weeks = useQuery({
    queryKey: ['weekend-weeks'],
    staleTime: 60 * 60_000,
    queryFn: async () => new Map((await q<{ id: string; sessions: { scheduled_start: string }[] }[]>(supabase.from('weekends').select('id, sessions(scheduled_start)')))
      .filter((w) => w.sessions?.length)
      .map((w) => [w.id, weekOf([...w.sessions].sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))[0].scheduled_start)])),
  });
  const thisWeek = weekOf(new Date().toISOString());
  const people = useMemo(() => [...new Set([userId!, ...(battles.data ?? []).map((b) => opponentIn(b, userId!))])].filter(Boolean), [battles.data, userId]);
  const scores = useQueries({
    queries: people.map((id) => ({
      queryKey: ['scores-of', id],
      queryFn: () => q<ScoreRow[]>(supabase.from('scores').select('*').eq('user_id', id).is('group_id', null)),
    })),
  });
  const names = useNames([...people, ...(friends.data?.friends ?? [])]);
  const nameOf = (id: string) => names.data?.find((n) => n.id === id)?.display_name ?? '…';
  const shield = profile?.spoiler_free !== false;
  const board = useMemo(() => {
    const seen = reveals.data ?? new Set<string>();
    const byUser = new Map(people.map((id, i) => [id, (scores[i]?.data ?? []).filter((r) => !shield || seen.has(r.session_id))]));
    const points = (u: string, w: string) => (byUser.get(u) ?? []).filter((r) => weeks.data?.get(r.weekend_id) === w).reduce((n, r) => n + r.points, 0);
    return battleBoard(battles.data ?? [], userId ?? '', points, thisWeek);
  }, [battles.data, people, scores, userId, thisWeek, weeks.data, reveals.data, shield]);
  const [error, setError] = useState<string | null>(null);
  const start = useMutation({
    mutationFn: (friend: string) => rpc('start_battle', { p_friend: friend }),
    onMutate: () => setError(null),
    onError: (e) => setError((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ['battles'] }),
  });

  if (!userId || battles.isLoading || battles.isError) return null;
  const cur = board.current;
  return (
    <BattleCard
      scope="this week's sessions"
      current={cur ? { opponent: nameOf(cur.opponent), me: cur.me, them: cur.them, endsIn: countdown(weekEnds(cur.week).toISOString()), record: board.records.get(cur.opponent) } : null}
      opponentId={cur?.opponent}
      onOpen={(id) => peek(id)}
      last={board.last && board.last.week === weekOf(new Date(Date.now() - 7 * 86_400_000).toISOString()) ? { ...board.last, opponent: nameOf(board.last.opponent) } : null}
      friends={(friends.data?.friends ?? []).map((id) => ({ id, name: nameOf(id) })).sort((a, b) => a.name.localeCompare(b.name))}
      onStart={(id) => start.mutate(id)}
      starting={start.isPending ? start.variables ?? null : null}
      error={error}
      onAddFriends={() => router.push('/friends')}
    />
  );
}
