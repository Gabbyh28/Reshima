import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { isNative } from './native';

/** The app's own address scheme (the same as its Android id). */
export const APP_SCHEME = 'app.petek.family';
/** Where sign-in (email link, Google) comes back to inside the app. */
export const AUTH_CALLBACK = `${APP_SCHEME}://auth`;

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
