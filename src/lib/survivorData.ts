/** Loading SURVIVOR: this season's race weekends, their podiums (Spoiler Shield respected) and the picks. */
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { q, rpc } from './api';
import { useCurrentSeason, useReveals, useWeekends } from './data';
import { survivorState, type SurvivorPick, type SurvivorWeekend } from './survivor';
import { useAuth } from '@/providers/AuthProvider';

interface PodiumRow { weekend_id: string; status: 'open' | 'settled' | 'void'; correct_option_ids: string[]; options: { id: string; key: string }[] }

export function useSurvivor() {
  const { profile } = useAuth();
  const season = useCurrentSeason();
  const weekends = useWeekends(season.data?.id);
  const reveals = useReveals();
  const ids = (weekends.data ?? []).map((w) => w.id);
  const podiums = useQuery({
    queryKey: ['survivor-podiums', ids.join(',')],
    enabled: ids.length > 0,
    refetchInterval: 60_000,
    queryFn: () => q<PodiumRow[]>(supabase.from('questions').select('weekend_id, status, correct_option_ids, options(id, key)').eq('key', 'r_podium').in('weekend_id', ids)),
  });
  const picks = useQuery({
    queryKey: ['survivor-picks', season.data?.id],
    enabled: !!season.data?.id,
    refetchInterval: 60_000,
    queryFn: () => q<SurvivorPick[]>(supabase.from('survivor_picks').select('user_id, weekend_id, driver_id').eq('season_id', season.data!.id)),
  });

  const data = useMemo(() => {
    const shield = profile?.spoiler_free !== false;
    const hidden = new Set<string>();
    const list: SurvivorWeekend[] = [];
    for (const w of weekends.data ?? []) {
      const race = w.sessions.find((s) => s.kind === 'race');
      if (!race || race.cancelled) continue;
      const pod = podiums.data?.find((p) => p.weekend_id === w.id);
      let result: SurvivorWeekend['result'] = null;
      if (pod?.status === 'void') result = 'void';
      else if (pod?.status === 'settled') {
        if (shield && !reveals.data?.has(race.id)) hidden.add(w.id);
        else result = pod.correct_option_ids.map((id) => pod.options.find((o) => o.id === id)?.key ?? '').filter(Boolean);
      }
      list.push({ id: w.id, round: w.round, name: w.name, locksAt: race.locks_at, result });
    }
    return { weekends: list, hidden, raceSession: new Map((weekends.data ?? []).map((w) => [w.id, w.sessions.find((s) => s.kind === 'race')?.id])), state: survivorState(list, picks.data ?? [], Date.now()) };
  }, [weekends.data, podiums.data, picks.data, reveals.data, profile?.spoiler_free]);

  return {
    season: season.data,
    ...data,
    picks: picks.data ?? [],
    isLoading: season.isLoading || weekends.isLoading || picks.isLoading,
    error: season.error ?? weekends.error ?? picks.error ?? podiums.error,
    refetch: () => { weekends.refetch(); picks.refetch(); podiums.refetch(); },
  };
}

export function useSurvivorPick() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ weekend, driver }: { weekend: string; driver: string }) => rpc('survivor_pick', { p_weekend: weekend, p_driver: driver }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['survivor-picks'] }),
  });
}
