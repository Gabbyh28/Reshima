import type { RealtimeHandlers, SyncTable } from '../sync/remote';
import type { Supabase } from './client';

const LIVE_TABLES: readonly SyncTable[] = [
  'items',
  'lists',
  'profiles',
  'product_memory',
  'shopping_trips',
];

/** Live row changes for the household (RLS applies to Realtime too). */
export function subscribeHousehold(supabase: Supabase) {
  return (householdId: string, handlers: RealtimeHandlers) => {
    let channel = supabase.channel(`household-rows:${householdId}`);
    for (const table of LIVE_TABLES) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
        (payload) => {
          if (payload.eventType !== 'DELETE') handlers.onRow(table, payload.new);
        },
      );
    }
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onConnected();
    });
    return () => void supabase.removeChannel(channel);
  };
}

export interface PresenceState {
  userId: string;
  /** Stage 7: "in the supermarket now". */
  shopping: boolean;
}

/** Who in the household has the app open right now. Returns a function that leaves. */
export function joinPresence(
  supabase: Supabase,
  householdId: string,
  me: PresenceState,
  onChange: (online: PresenceState[]) => void,
): () => void {
  const channel = supabase.channel(`household-presence:${householdId}`, {
    config: { presence: { key: me.userId } },
  });
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState<PresenceState>();
      const online = Object.values(state)
        .map((entries) => entries[0])
        .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined)
        .map(({ userId, shopping }) => ({ userId, shopping }));
      onChange(online);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') void channel.track(me);
    });
  return () => void supabase.removeChannel(channel);
}
