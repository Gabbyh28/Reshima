/**
 * Keeps the screen on while shopping. The browser releases the lock whenever the page is hidden,
 * so it is taken again when the page comes back. Returns a function that lets the screen sleep.
 * Where the API is missing (older browsers; the native plugin comes in stage 8) it does nothing.
 */
export function keepScreenOn(): () => void {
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
