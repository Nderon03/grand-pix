import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { q, rpc } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Entity } from './bank';

export interface Mine { name: string; correct: boolean; points: number | null; share: number | null; provisional?: boolean }
export interface Corner { corner: number; difficulty: 'easy' | 'medium' | 'hard'; category: string; kind: Entity['kind']; prompt: string; pool: number; final: boolean; mine: Mine | null }
export interface Today { day: string; players: number; corners: Corner[] }
export type Top = { name: string; share: number; count: number }[];
export interface SubmitResult { correct: boolean; name: string | null; points: number; share: number | null; answered: number; provisional?: boolean; top: Top; pool: number; example: string | null }
export interface Results { day: string; final: boolean; players: number; beaten: number; rank: number; total: number | null; streak: number }
export interface Week { week_start: string; players: number; me: { rank: number; total: number; days: number } | null; leaders: { user_id: string; name: string; username: string; total: number; days: number; rank: number }[] }

export const useOLToday = () => useQuery({ queryKey: ['ol-today'], queryFn: () => rpc<Today>('ol_today'), refetchInterval: 60_000 });
export const useOLResults = (enabled: boolean) => useQuery({ queryKey: ['ol-results'], enabled, queryFn: () => rpc<Results>('ol_results') });
export const useOLWeek = (league: string) => useQuery({ queryKey: ['ol-week', league], queryFn: () => rpc<Week>('ol_week', { p_group: league === 'global' ? null : league }) });
export const useOLAll = (day: string | undefined, corner: number | null) =>
  useQuery({ queryKey: ['ol-all', day, corner], enabled: !!day && corner !== null, queryFn: () => rpc<{ name: string; count: number; share: number }[]>('ol_all_answers', { p_day: day, p_corner: corner }) });

/** The names you can type (drivers, teams, circuits) — answers themselves never come down. */
export const useOLEntities = () =>
  useQuery({ queryKey: ['ol-entities'], staleTime: Infinity, queryFn: () => q<(Entity & { aliasList: string[] })[]>(supabase.from('ol_entities').select('id, kind, name, fame, aliasList:aliases')) });

export function useOLSubmit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { corner: number; answer: string | null }) => rpc<SubmitResult>('ol_submit', { p_corner: v.corner, p_answer: v.answer }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['ol-today'] });
      qc.invalidateQueries({ queryKey: ['ol-results'] });
      qc.invalidateQueries({ queryKey: ['ol-week'] });
    },
  });
}
