import type { CapacitorConfig } from '@capacitor/cli';

/** The Android app wraps the same build as the website (dist/). */
const config: CapacitorConfig = {
  // Permanent once the app is published: Android tells apps apart by this id.
  appId: 'app.petek.family',
  appName: 'רשימה',
  webDir: 'dist',
  android: {
    // Hebrew is right-to-left in the native parts too (dialogs, permission prompts).
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: '#d9cfbd',
      showSpinner: false,
    },
    Keyboard: {
      resize: 'body',
    },
  },
};

export default config;
