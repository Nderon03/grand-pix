/** The browser tab's title for a page: "Season · Grand Pix". */
export const APP_NAME = 'Grand Pix';

const PAGES: Record<string, string> = {
  '': 'Race week',
  'outside-line': 'Outside Line',
  'season': 'Season',
  'groups': 'Groups',
  'me': 'Garage',
  'admin': 'Race control',
  'driver': 'Driver',
  'forgot-password': 'Reset password',
  'reset-password': 'New password',
  'friends': 'Friends',
  'group': 'Group',
  'join': 'Join group',
  'sign-in': 'Sign in',
  'sign-up': 'Sign up',
  'survivor': 'Survivor',
  'weekend': 'Race weekend',
};

export function pageTitle(pathname: string): string {
  const first = (pathname ?? '').split('?')[0].split('/').filter(Boolean)[0] ?? '';
  const page = PAGES[first];
  return page ? `${page} · ${APP_NAME}` : APP_NAME;
}
