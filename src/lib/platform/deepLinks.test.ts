import { appHandoffUrl, authReturnUrl, isAuthCallback } from './deepLinks';

describe('sign-in links for the Android app', () => {
  it('come back to the website, on a page Supabase already allows', () => {
    vi.stubEnv('VITE_PUBLIC_URL', 'https://petek-omega.vercel.app');
    expect(authReturnUrl()).toBe('https://petek-omega.vercel.app/auth/app');
    vi.unstubAllEnvs();
  });

  it('are recognized both as an App Link and as the app scheme', () => {
    expect(isAuthCallback(new URL('https://petek-omega.vercel.app/auth/app?code=abc'))).toBe(true);
    expect(isAuthCallback(new URL('app.petek.family://auth?code=abc'))).toBe(true);
    expect(isAuthCallback(new URL('https://petek-omega.vercel.app/join/K7PQ2M'))).toBe(false);
  });

  it('are handed from a browser to the app with an Android intent link', () => {
    expect(appHandoffUrl('?code=abc')).toBe(
      'intent://auth?code=abc#Intent;scheme=app.petek.family;package=app.petek.family;end',
    );
  });
});
