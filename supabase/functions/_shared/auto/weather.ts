/**
 * The race-day forecast (Open-Meteo, free, no key): the chance of rain while the race is on.
 * Used when the Weekend Card is built, so the wet-tyres question is priced for the weather.
 */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

export function forecastUrl(lat: number, lon: number, raceStart: string): string {
  const day = raceStart.slice(0, 10);
  return `${OPEN_METEO}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=precipitation_probability&timezone=GMT&start_date=${day}&end_date=${day}`;
}

/** Highest hourly chance of rain (0–1) from the hour the race starts to two hours after; null if unknown. */
export function rainChance(json: Json | null, raceStart: string): number | null {
  const times: string[] = json?.hourly?.time ?? [];
  const probs: (number | null)[] = json?.hourly?.precipitation_probability ?? [];
  const start = Date.parse(raceStart);
  const from = start - (start % 3_600_000);
  const vals = times
    .map((t, i) => ({ at: Date.parse(`${t}:00Z`), p: probs[i] }))
    .filter((x) => x.at >= from && x.at <= start + 2 * 3_600_000 && typeof x.p === 'number')
    .map((x) => x.p as number);
  return vals.length ? Math.max(...vals) / 100 : null;
}

/** Circuit location from Jolpica's /{year}/{round}.json. */
export function circuitLocation(json: Json | null): { lat: number; lon: number } | null {
  const loc = json?.MRData?.RaceTable?.Races?.[0]?.Circuit?.Location;
  const lat = Number(loc?.lat);
  const lon = Number(loc?.long);
  return Number.isFinite(lat) && Number.isFinite(lon) && loc ? { lat, lon } : null;
}
