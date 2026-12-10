import { App } from '@capacitor/app';
import { isNative } from './native';

/**
 * Android's back button. The handler returns true when it handled the press (say, by closing
 * a sheet); otherwise the app goes to the background, like any Android app on its first screen.
 */
export function onBackButton(handler: () => boolean): () => void {
  if (!isNative()) return () => undefined;
  const listener = App.addListener('backButton', () => {
    if (!handler()) void App.minimizeApp();
  });
  return () => void listener.then((l) => l.remove());
}
