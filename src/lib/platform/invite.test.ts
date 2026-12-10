import { inviteLink, joinCodeFrom } from './invite';

describe('invite links', () => {
  it('reads the code from the website link and from the app link', () => {
    expect(joinCodeFrom(new URL('https://petek.example/join/K7PQ2M'))).toBe('K7PQ2M');
    expect(joinCodeFrom(new URL('https://petek.example/?join=k7pq2m'))).toBe('K7PQ2M');
    expect(joinCodeFrom(new URL('app.petek.family://join/K7PQ2M'))).toBe('K7PQ2M');
    expect(joinCodeFrom(new URL('app.petek.family://auth?code=abc'))).toBeUndefined();
    expect(joinCodeFrom(new URL('https://petek.example/?join=NOT-A-CODE'))).toBeUndefined();
  });

  it('shares the website address, set by VITE_PUBLIC_URL when there is one', () => {
    expect(inviteLink('K7PQ2M')).toBe(`${window.location.origin}/join/K7PQ2M`);
    vi.stubEnv('VITE_PUBLIC_URL', 'https://petek-omega.vercel.app/');
    expect(inviteLink('K7PQ2M')).toBe('https://petek-omega.vercel.app/join/K7PQ2M');
    vi.unstubAllEnvs();
  });
});
