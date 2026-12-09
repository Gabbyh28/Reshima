export type HapticStrength = 'light' | 'medium';

const PATTERN: Record<HapticStrength, number> = { light: 8, medium: 18 };

/**
 * A short vibration on a status change. On the web this uses the Vibration API where it exists
 * (Android Chrome); the native Capacitor implementation replaces it in stage 8.
 */
export function haptic(strength: HapticStrength = 'light'): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate(PATTERN[strength]);
  }
}
