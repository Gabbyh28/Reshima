import { setAiAccessToken } from '../ai/refine';
import type { RealtimeSource, Remote } from '../sync/remote';
import { createAccountApi, type AccountApi } from './account';
import { getSupabase } from './client';
import { joinPresence, subscribeHousehold, type PresenceState } from './realtime';
import { createSupabaseRemote } from './remote';

export type JoinPresence = (
  householdId: string,
  me: PresenceState,
  onChange: (online: PresenceState[]) => void,
) => () => void;

/** Everything the app needs from the backend, behind interfaces that tests can replace. */
export interface Services {
  account: AccountApi;
  remote: Remote;
  realtime: RealtimeSource;
  presence: JoinPresence;
}

/** `null` when Supabase is not configured: the app then runs local-only. */
export function createServices(): Services | null {
  const supabase = getSupabase();
  if (!supabase) return null;
  setAiAccessToken(async () => (await supabase.auth.getSession()).data.session?.access_token);
  return {
    account: createAccountApi(supabase),
    remote: createSupabaseRemote(supabase),
    realtime: subscribeHousehold(supabase),
    presence: (householdId, me, onChange) => joinPresence(supabase, householdId, me, onChange),
  };
}
