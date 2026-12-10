import { useCallback } from 'react';
import { setSetting } from '../../lib/db/settings';
import { finishShopping } from '../../lib/db/trips';
import { haptic } from '../../lib/platform/haptics';
import { prefersReducedMotion } from '../../lib/platform/motion';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';

/**
 * Ending a trip: the sheet is torn off the pad (unless motion is reduced), and once it has fallen
 * away the trip is archived and shopping mode ends.
 */
export function useFinishTrip(listId: string, finishedBy: string) {
  const tearing = useUi((s) => s.tearing);
  const setTearing = useUi((s) => s.setTearing);
  const showSnackbar = useUi((s) => s.showSnackbar);

  const archive = useCallback(async () => {
    try {
      const trip = await finishShopping(listId, finishedBy);
      await setSetting('shoppingListId', null);
      if (trip) showSnackbar({ message: he.finishDone });
    } catch {
      showSnackbar({ message: he.errorGeneric });
    } finally {
      setTearing(false);
    }
  }, [listId, finishedBy, setTearing, showSnackbar]);

  const start = useCallback(() => {
    haptic('medium');
    if (prefersReducedMotion()) void archive();
    else setTearing(true);
  }, [archive, setTearing]);

  return { tearing, start, onTorn: () => void archive() };
}
