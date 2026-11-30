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

/** Results are held this long after a session ends: stewards often hand out penalties after the flag. */
export const SETTLE_COOLDOWN_MINUTES = 180;
/** Official changes within this window rescore the card; after it, results are final. */
export const CORRECTION_WINDOW_DAYS = 7;

export function canSettle(endsAt: string, now: Date = new Date(), force = false): boolean {
  return force || now.getTime() >= Date.parse(endsAt) + SETTLE_COOLDOWN_MINUTES * 60_000;
}

export function inCorrectionWindow(endsAt: string, now: Date = new Date()): boolean {
  return now.getTime() <= Date.parse(endsAt) + CORRECTION_WINDOW_DAYS * 86_400_000;
}
