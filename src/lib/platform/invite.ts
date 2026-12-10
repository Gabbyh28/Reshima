import { APP_SCHEME, publicOrigin } from './deepLinks';

const KEY = 'petek.joinCode';
const PARAM = 'join';
const CODE = /^[A-Z2-9]{6}$/;

const JOIN_PATH = /^\/join\/([^/]+)\/?$/;

/**
 * The invite code in a link: `…/join/CODE` (what the app shares; Android opens the app for
 * these), the older `…/?join=CODE`, or `app.petek.family://join/CODE`.
 */
export function joinCodeFrom(url: URL): string | undefined {
  const raw =
    url.searchParams.get(PARAM) ??
    JOIN_PATH.exec(url.pathname)?.[1] ??
    (url.protocol === `${APP_SCHEME}:` && url.hostname === 'join'
      ? url.pathname.replace(/^\//, '')
      : null);
  const code = raw?.trim().toUpperCase();
  return code && CODE.test(code) ? code : undefined;
}

/** Keeps an invite code until the user is signed in and choosing a household. */
export function rememberJoinCode(code: string): void {
  sessionStorage.setItem(KEY, code);
}

/**
 * An invite link looks like `https://…/join/K7PQ2M`. The code is kept in sessionStorage (it
 * must survive the sign-in redirect) and removed from the address bar.
 */
export function takeJoinCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const fromPath = JOIN_PATH.test(url.pathname);
  if (!url.searchParams.has(PARAM) && !fromPath) return;
  const code = joinCodeFrom(url);
  if (code) rememberJoinCode(code);
  url.searchParams.delete(PARAM);
  if (fromPath) url.pathname = '/';
  window.history.replaceState(null, '', url);
}

export function pendingJoinCode(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem(KEY) ?? '';
}

export function clearJoinCode(): void {
  if (typeof window !== 'undefined') sessionStorage.removeItem(KEY);
}

/** A link to share: always the website, and Android opens the app instead where it is installed. */
export function inviteLink(code: string): string {
  return `${publicOrigin()}/join/${code}`;
}
