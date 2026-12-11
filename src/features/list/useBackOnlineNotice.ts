import { useEffect } from 'react';
import { useSyncState } from '../../store/sync';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';

/**
 * After a stretch without a network, says so once everything waiting has gone out: "הרשת חזרה ✓
 * 3 שינויים נשלחו למשפחה". Quiet when nothing was waiting.
 */
export function useBackOnlineNotice(synced: boolean) {
  const showSnackbar = useUi((s) => s.showSnackbar);
  useEffect(() => {
    if (!synced) return;
    let waiting = 0;
    let offline = useSyncState.getState().status === 'offline';
    return useSyncState.subscribe((state) => {
      if (state.status === 'offline') {
        offline = true;
        waiting = Math.max(waiting, state.pending);
        return;
      }
      if (offline && state.status === 'synced') {
        if (waiting > 0 && state.pending === 0) showSnackbar({ message: he.syncBack(waiting) });
        offline = false;
        waiting = 0;
      }
    });
  }, [synced, showSnackbar]);
}
