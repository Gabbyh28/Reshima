const KEY = 'petek.joinCode';
const PARAM = 'join';

/**
 * An invite link looks like `https://…/?join=K7PQ2M`. The code is kept in sessionStorage (it
 * must survive the sign-in redirect) and removed from the address bar.
 */
export function takeJoinCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const code = url.searchParams.get(PARAM);
  if (!code) return;
  sessionStorage.setItem(KEY, code.trim().toUpperCase());
  url.searchParams.delete(PARAM);
  window.history.replaceState(null, '', url);
}

export function pendingJoinCode(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem(KEY) ?? '';
}

export function clearJoinCode(): void {
  if (typeof window !== 'undefined') sessionStorage.removeItem(KEY);
}

export function inviteLink(code: string): string {
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set(PARAM, code);
  return url.toString();
}
