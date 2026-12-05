import { supabase } from './supabase';
import { isDemo } from './env';
import { demoQuery, demoRpc } from '@/demo/server';

const FRIENDLY: Record<string, string> = {
  parc_ferme: 'Parc Fermé. Picks for this section are closed.',
  not_friends: 'You can only battle your friends.',
  not_connected: 'You can only react to friends and people in your groups.',
  not_locked_yet: 'You can react once it’s locked.',
  already_battling: 'You’ve already got a battle on this week.',
  friend_busy: 'They’ve already got a battle on this week. Pick someone else.',
  picks_not_open: 'These picks aren’t open yet.',
  invalid_code: 'That invite code does not exist.',
  not_pushable: 'Your Push Lap can’t go on this question.',
  invalid_slot: 'Pick P1, P2 or P3.',
  too_many_groups: 'You’re in the maximum number of groups.',
  group_full: 'That group is full.',
  not_signed_in: 'Please sign in again.',
  picks_incomplete: 'Answer every question in this section first, then confirm.',
  season_pick_final: 'Season picks are final. That one’s already locked in.',
  question_not_found: 'That question has gone. Pull down to refresh.',
  host_only: 'Only the group’s host can do that.',
};

export class AppError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export function toAppError(e: unknown): AppError {
  const err = e as { message?: string; code?: string };
  const msg = err?.message ?? 'Something went wrong';
  const key = Object.keys(FRIENDLY).find((k) => msg.includes(k));
  return new AppError(key ?? err?.code ?? 'error', key ? FRIENDLY[key] : msg);
}

/** `schema` reaches a function in another schema of the shared project (e.g. 'public' for Sports Brain). */
export async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>, opts?: { schema?: string }): Promise<T> {
  if (isDemo) {
    // the demo has no server, but behaves like it when you go offline
    if (typeof navigator !== 'undefined' && (navigator as { onLine?: boolean }).onLine === false) throw new TypeError('Failed to fetch');
    try { return (await demoRpc(fn, args ?? {})) as T; } catch (e) { throw toAppError(e); }
  }
  const { data, error } = await (opts?.schema ? supabase.schema(opts.schema) : supabase).rpc(fn, args ?? {});
  if (error) throw toAppError(error);
  return data as T;
}

export async function q<T = unknown>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  if (isDemo) {
    try { return (await demoQuery(p as never)) as T; } catch (e) { throw toAppError(e); }
  }
  const { data, error } = await p;
  if (error) throw toAppError(error);
  return data as T;
}

export async function invoke<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  if (isDemo) {
    if (body.demo_simulate) return { log: [(await import('@/demo/store')).simulateWeekend()] } as T;
    return { log: ['demo mode: the Autopilot runs on the real server'] } as T;
  }
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // the browser couldn't reach it at all: almost always "not deployed yet" (a missing function
    // answers without CORS headers, so the browser hides the real 404)
    if ((error as { name?: string }).name === 'FunctionsFetchError') {
      throw new AppError('unreachable', `Can't reach the ${name} function. Is it deployed? Run: npm run functions:deploy`);
    }
    const ctx = (error as { context?: Response }).context;
    const payload = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null;
    throw new AppError(payload?.error?.code ?? 'error', payload?.error?.message ?? error.message);
  }
  return data as T;
}
