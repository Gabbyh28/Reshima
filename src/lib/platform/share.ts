import { isNative } from './native';
export type ShareResult = 'shared' | 'copied' | 'failed';

/** The system share sheet where there is one (phones), otherwise the clipboard. */
export async function shareOrCopy(data: {
  title: string;
  text: string;
  url: string;
}): Promise<ShareResult> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share(data);
      return 'shared';
    }
    await navigator.clipboard.writeText(`${data.text}\n${data.url}`);
    return 'copied';
  } catch (error) {
    // The user closed the share sheet: not a failure worth reporting.
    if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    return 'failed';
  }
}

/** Can the system share sheet take plain text here? (Phones' browsers; not the app's WebView.) */
export function canShareText(): boolean {
  return typeof navigator.share === 'function';
}

/** Opens WhatsApp with the text ready to send; the user picks the chat there. */
export function openWhatsApp(text: string): void {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  // In the app, Capacitor hands any address that is not its own to Android, which opens WhatsApp.
  if (isNative()) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}

export async function shareText(title: string, text: string): Promise<ShareResult> {
  try {
    await navigator.share({ title, text });
    return 'shared';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
