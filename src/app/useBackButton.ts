import { useEffect } from 'react';
import { onBackButton } from '../lib/platform/backButton';

/**
 * Android's back button closes the sheet on top, the way Escape does (every sheet is a native
 * <dialog> whose cancel event closes it). With no sheet open, the app goes to the background.
 */
export function useBackButton(): void {
  useEffect(
    () =>
      onBackButton(() => {
        const open = [...document.querySelectorAll('dialog[open]')];
        const top = open[open.length - 1];
        if (!top) return false;
        top.dispatchEvent(new Event('cancel', { cancelable: true }));
        return true;
      }),
    [],
  );
}
