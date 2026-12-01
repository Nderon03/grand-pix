import { normaliseSupabaseUrl } from './supabaseUrl';

export const env = {
  supabaseUrl: normaliseSupabaseUrl(process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''),
  supabaseAnonKey: (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim().replace(/^["']|["']$/g, ''),
  /** GRAND PIX's tables live in their own schema, so it can share a Supabase project. */
  schema: (process.env.EXPO_PUBLIC_SUPABASE_SCHEMA ?? 'grandpix').trim() || 'grandpix',
  appUrl: (process.env.EXPO_PUBLIC_APP_URL ?? '').trim().replace(/\/+$/, ''),
  /** sign-in providers switched on in Supabase, e.g. "google". Empty = email link only. */
  oauthProviders: (process.env.EXPO_PUBLIC_OAUTH_PROVIDERS ?? '').split(',').map((x: string) => x.trim().toLowerCase()).filter(Boolean),
};
/** Demo mode: the app runs on made-up data held in memory (see src/demo). Never on in a real build. */
export const isDemo = process.env.EXPO_PUBLIC_DEMO === '1';
export const isConfigured = isDemo || Boolean(env.supabaseUrl && env.supabaseAnonKey);
