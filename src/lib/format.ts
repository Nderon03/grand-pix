/** Dates are stored in UTC and shown in the viewer's local time. */
export function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** "18:40" in the viewer's time. */
export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function countdown(iso: string, now = Date.now()): string {
  const ms = Date.parse(iso) - now;
  if (ms <= 0) return 'Parc Fermé';
  const m = Math.floor(ms / 60_000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}

/** Days, hours, minutes left — for the big countdown on the home screen. */
export function countdownParts(iso: string, now = Date.now()): [string, number][] {
  const ms = Math.max(0, Date.parse(iso) - now);
  return [['Days', Math.floor(ms / 86_400_000)], ['Hrs', Math.floor((ms % 86_400_000) / 3_600_000)], ['Mins', Math.floor((ms % 3_600_000) / 60_000)]];
}

/** "×1.42" — the early-call bonus on a season pick made now. */
export function earlyBonus(opensAt: string, locksAt: string, now = Date.now()): number {
  const open = Date.parse(opensAt);
  const lock = Date.parse(locksAt);
  if (!(lock > open)) return 1;
  const frac = Math.max(0, Math.min(1, (lock - now) / (lock - open)));
  return Math.round((1 + 0.5 * frac) * 100) / 100;
}
