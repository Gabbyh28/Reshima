import { KeepAwake } from '@capacitor-community/keep-awake';
import { isNative } from './native';

/**
 * Keeps the screen on while shopping. Inside the app the native plugin holds it for as long as
 * needed. In a browser the Wake Lock API is used. The browser releases the lock whenever the page is hidden,
 * so it is taken again when the page comes back. Returns a function that lets the screen sleep.
 * Where the API is missing (older browsers) it does nothing.
 */
export function keepScreenOn(): () => void {
  if (isNative()) {
    void KeepAwake.keepAwake().catch(() => undefined);
    return () => void KeepAwake.allowSleep().catch(() => undefined);
  }
  const wakeLock = (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock;
  if (!wakeLock) return () => undefined;

  let sentinel: WakeLockSentinel | null = null;
  let active = true;
  const acquire = async () => {
    if (!active || document.visibilityState !== 'visible') return;
    try {
      sentinel = await wakeLock.request('screen');
    } catch {
      // Denied (battery saver, no user gesture yet): the screen may sleep, nothing breaks.
    }
  };
  const onVisible = () => void acquire();
  document.addEventListener('visibilitychange', onVisible);
  void acquire();

  return () => {
    active = false;
    document.removeEventListener('visibilitychange', onVisible);
    void sentinel?.release().catch(() => undefined);
    sentinel = null;
  };
}
