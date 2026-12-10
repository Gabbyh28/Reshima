import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { isNative } from './native';

/** The app's own address scheme (the same as its Android id). */
export const APP_SCHEME = 'app.petek.family';
/** The app's own sign-in address (what the website's hand-off page opens). */
export const AUTH_CALLBACK = `${APP_SCHEME}://auth`;

/**
 * Sign-in from the app comes back to this page of the website. Android opens the app for it
 * (App Link); if a browser opens it instead, the page hands the code over to the app. It is on
 * the website's own domain, which Supabase already allows as a redirect.
 */
export const WEB_AUTH_PATH = '/auth/app';

export function authReturnUrl(): string {
  return `${publicOrigin()}${WEB_AUTH_PATH}`;
}

/** Is this link the end of a sign-in (in either form)? */
export function isAuthCallback(url: URL): boolean {
  return url.href.startsWith(AUTH_CALLBACK) || url.pathname === WEB_AUTH_PATH;
}

/** An Android intent link that opens the app with the same query (the sign-in code). */
export function appHandoffUrl(search: string): string {
  return `intent://auth${search}#Intent;scheme=${APP_SCHEME};package=${APP_SCHEME};end`;
}

/**
 * Links that open the app: the sign-in callback, `app.petek.family://join/CODE`, and the
 * website's own invite links (App Links). Also delivers the link the app was launched with.
 */
export function onDeepLink(handler: (url: URL) => void): () => void {
  if (!isNative()) return () => undefined;
  const deliver = (raw: string | undefined) => {
    if (!raw) return;
    try {
      handler(new URL(raw));
    } catch {
      // Not a URL we understand.
    }
  };
  void App.getLaunchUrl().then((launch) => deliver(launch?.url));
  const listener = App.addListener('appUrlOpen', (event) => deliver(event.url));
  return () => void listener.then((l) => l.remove());
}

/** Opens a page in the system browser (Google sign-in must not run inside the app's WebView). */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) await Browser.open({ url });
  else window.location.assign(url);
}

export async function closeExternal(): Promise<void> {
  if (isNative()) await Browser.close().catch(() => undefined);
}

/** The website's address, for links shared with others (inside the app the page is localhost). */
export function publicOrigin(): string {
  const configured: unknown = import.meta.env.VITE_PUBLIC_URL;
  if (typeof configured === 'string' && configured) return configured.replace(/\/$/, '');
  return window.location.origin;
}
