/**
 * Parc Fermé: when each section of the Weekend Card locks. The rule: the session's SCHEDULED start.
 * A delayed session doesn't move the lock (nothing can be known yet); a session brought forward
 * does; an admin can always lock earlier (emergency).
 */
export interface LockInput {
  scheduledStart: string;
  /** set if the session was brought forward */
  movedStart?: string | null;
  /** admin emergency lock */
  lockedEarlyAt?: string | null;
}

export function sectionLocksAt({ scheduledStart, movedStart, lockedEarlyAt }: LockInput): string {
  const times = [scheduledStart, movedStart, lockedEarlyAt].filter((t): t is string => !!t).map((t) => Date.parse(t));
  return new Date(Math.min(...times)).toISOString();
}

export function isLocked(locksAt: string, now: Date = new Date()): boolean {
  return now.getTime() >= Date.parse(locksAt);
}

/**
 * Results go out this long after a session ends, marked PROVISIONAL (and only where the sources
 * agree), then are re-checked every 15 minutes until they're FINAL: stewards hand out most
 * penalties within a few hours of the flag.
 */
export const SETTLE_COOLDOWN_MINUTES = 30;
export const FINAL_AFTER_MINUTES = 180;
/** Provisional until 3 hours after the session; official changes after that still rescore for 7 days. */
export function isFinal(endsAt: string, now: Date = new Date()): boolean {
  return now.getTime() >= Date.parse(endsAt) + FINAL_AFTER_MINUTES * 60_000;
}
/** Official changes within this window rescore the card; after it, results are final. */
export const CORRECTION_WINDOW_DAYS = 7;

export function canSettle(endsAt: string, now: Date = new Date(), force = false): boolean {
  return force || now.getTime() >= Date.parse(endsAt) + SETTLE_COOLDOWN_MINUTES * 60_000;
}

export function inCorrectionWindow(endsAt: string, now: Date = new Date()): boolean {
  return now.getTime() <= Date.parse(endsAt) + CORRECTION_WINDOW_DAYS * 86_400_000;
}
