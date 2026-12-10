import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { isNative } from './native';

export type HapticStrength = 'light' | 'medium';

const PATTERN: Record<HapticStrength, number> = { light: 8, medium: 18 };

/**
 * A short vibration on a status change: the phone's haptic engine inside the app, the
 * Vibration API in a browser that has one (Android Chrome).
 */
export function haptic(strength: HapticStrength = 'light'): void {
  if (isNative()) {
    void Haptics.impact({
      style: strength === 'light' ? ImpactStyle.Light : ImpactStyle.Medium,
    }).catch(() => undefined);
    return;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(PATTERN[strength]);
  }
}
