import { useEffect } from 'react';
import type { Services } from '../../lib/supabase/services';
import { SyncEngine } from '../../lib/sync/engine';
import { useSyncState } from '../../store/sync';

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
    const leavePresence = services.presence(householdId, { userId, shopping: false }, (online) =>
      setOnline(online.map((entry) => entry.userId)),
    );
    return () => {
      engine.stop();
      leavePresence();
      reset();
    };
  }, [services, householdId, userId, setStatus, setOnline, reset]);
}
