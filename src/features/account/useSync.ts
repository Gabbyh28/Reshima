import { useEffect } from 'react';
import type { Services } from '../../lib/supabase/services';
import { SyncEngine } from '../../lib/sync/engine';
import { useSyncState } from '../../store/sync';
import { useSettings } from '../list/useListData';

/** Runs the sync engine and presence for as long as the household is open on screen. */
export function useSync(services: Services, householdId: string, userId: string): void {
  const setStatus = useSyncState((s) => s.setStatus);
  const setOnline = useSyncState((s) => s.setOnline);
  const reset = useSyncState((s) => s.reset);

  useEffect(() => {
    const engine = new SyncEngine({
      remote: services.remote,
      realtime: services.realtime,
      householdId,
      userId,
      onStatus: setStatus,
    });
    engine.start();
    return () => {
      engine.stop();
      reset();
    };
  }, [services, householdId, userId, setStatus, reset]);

  // Presence: who has the note open, and who is at the store right now.
  const shopping = (useSettings()?.shoppingListId ?? null) !== null;
  useEffect(
    () =>
      services.presence(householdId, { userId, shopping }, (online) =>
        setOnline(
          online.map((entry) => entry.userId),
          online.filter((entry) => entry.shopping).map((entry) => entry.userId),
        ),
      ),
    [services, householdId, userId, shopping, setOnline],
  );
}
