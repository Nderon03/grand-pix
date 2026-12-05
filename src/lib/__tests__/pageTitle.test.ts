import { pageTitle } from '@/lib/pageTitle';

describe('pageTitle', () => {
  it('names the page and the app', () => {
    expect(pageTitle('/')).toBe('Race week · Grand Pix');
    expect(pageTitle('/groups')).toBe('Groups · Grand Pix');
    expect(pageTitle('/friends?x=1')).toBe('Friends · Grand Pix');
  });
  it('falls back to the app name', () => {
    expect(pageTitle('/nowhere')).toBe('Grand Pix');
    expect(pageTitle('')).toBe('Race week · Grand Pix');
  });
});
