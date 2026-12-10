import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

/** The app's own native audio module (android/.../AudioPlugin.java). */
const PetekAudio = registerPlugin<{
  quiet: (options: { level: number }) => Promise<void>;
  restore: () => Promise<void>;
}>('PetekAudio');

/** The recognizer's stop beep plays a moment after listening ends: restore after it. */
const RESTORE_DELAY_MS = 900;

/**
 * Softens the speech recognizer's start/stop beeps (about a fifth of the volume) for as long as
 * the app listens. Returns a function that puts the volume back. Does nothing in a browser.
 */
export function quietRecognizerBeeps(level = 0.2): () => void {
  if (!isNative()) return () => undefined;
  void PetekAudio.quiet({ level }).catch(() => undefined);
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    window.setTimeout(() => void PetekAudio.restore().catch(() => undefined), RESTORE_DELAY_MS);
  };
}
