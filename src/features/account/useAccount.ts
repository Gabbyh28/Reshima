import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSetting, saveMe, setSetting } from '../../lib/db/settings';
import { isAuthCallback, onDeepLink } from '../../lib/platform/deepLinks';
import { clearJoinCode, joinCodeFrom, rememberJoinCode } from '../../lib/platform/invite';
import { AccountError, type AccountErrorCode, type Profile } from '../../lib/supabase/account';
import type { Services } from '../../lib/supabase/services';
import { adoptLocalData, resetLocalData } from '../../lib/sync/adopt';
import { inkCss, type InkId } from '../../lib/types';

export type AccountState =
  | { phase: 'loading' }
  | { phase: 'signedOut' }
  /** Signed in, but no name and ink yet. */
  | { phase: 'profile'; userId: string; profile: Profile | null }
  /** Has a profile, needs to create or join a household. */
  | { phase: 'household'; userId: string; profile: Profile }
  | { phase: 'ready'; userId: string; householdId: string };

const errorCode = (error: unknown): AccountErrorCode =>
  error instanceof AccountError ? error.code : 'unknown';
const errorDetailOf = (error: unknown): string | null =>
  error instanceof AccountError
    ? (error.detail ?? null)
    : error instanceof Error
      ? error.message
      : null;

/**
 * Who is signed in and where they stand: sign in → name and ink → household → the list.
 * A device that already synced with a household opens straight to the list, even offline.
 */
export function useAccount(services: Services) {
  const { account, remote } = services;
  const [state, setState] = useState<AccountState>({ phase: 'loading' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AccountErrorCode | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const current = useRef<string | null>(null);

  const enterHousehold = useCallback(
    async (userId: string, profile: Profile, householdId: string) => {
      if ((await getSetting('householdId')) !== householdId) {
        await adoptLocalData(remote, householdId, userId);
      }
      await setSetting('me', {
        id: userId,
        name: profile.display_name,
        ink: inkCss(profile.ink_color),
      });
      clearJoinCode();
      setState({ phase: 'ready', userId, householdId });
    },
    [remote],
  );

  const resolve = useCallback(
    async (session: Session | null) => {
      const userId = session?.user.id ?? null;
      if (!userId) {
        current.current = null;
        setState({ phase: 'signedOut' });
        return;
      }
      if (current.current === userId) return;
      current.current = userId;

      // Known device: open the list at once; the network is not needed for that.
      const [cachedHousehold, me] = await Promise.all([
        getSetting('householdId'),
        getSetting('me'),
      ]);
      if (cachedHousehold && me.id === userId) {
        setState({ phase: 'ready', userId, householdId: cachedHousehold });
        return;
      }
      try {
        const profile = await account.fetchProfile(userId);
        if (!profile) setState({ phase: 'profile', userId, profile: null });
        else if (!profile.household_id) setState({ phase: 'household', userId, profile });
        else await enterHousehold(userId, profile, profile.household_id);
      } catch (cause) {
        current.current = null;
        setError(errorCode(cause));
        setErrorDetail(errorDetailOf(cause));
        setState({ phase: 'signedOut' });
      }
    },
    [account, enterHousehold],
  );

  useEffect(() => {
    let active = true;
    void account.getSession().then((session) => {
      if (active) void resolve(session);
    });
    const unsubscribe = account.onSessionChange((session) => void resolve(session));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [account, resolve]);

  /** Runs an action with a busy flag and a friendly error. */
  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    setErrorDetail(null);
    try {
      await action();
      return true;
    } catch (cause) {
      setError(errorCode(cause));
      setErrorDetail(errorDetailOf(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  // In the app: sign-in links and invite links arrive as deep links.
  useEffect(
    () =>
      onDeepLink((url) => {
        const code = joinCodeFrom(url);
        if (code) rememberJoinCode(code);
        if (isAuthCallback(url)) void run(() => account.completeRedirect(url));
      }),
    [account, run],
  );

  const saveProfile = (name: string, ink: InkId) =>
    run(async () => {
      if (state.phase !== 'profile' && state.phase !== 'household') return;
      const { userId } = state;
      await account.saveProfile(userId, name, ink, state.profile !== null);
      const profile = await account.fetchProfile(userId);
      if (!profile) throw new AccountError('unknown');
      if (profile.household_id) await enterHousehold(userId, profile, profile.household_id);
      else setState({ phase: 'household', userId, profile });
    });

  /** Settings: a new name or ink for someone already in a household. */
  const updateProfile = (name: string, ink: InkId) =>
    run(async () => {
      if (state.phase !== 'ready') return;
      await account.saveProfile(state.userId, name, ink, true);
      await saveMe({ id: state.userId, name: name.trim(), ink: inkCss(ink) });
    });

  const createHousehold = () =>
    run(async () => {
      if (state.phase !== 'household') return;
      const householdId = await account.createHousehold();
      await enterHousehold(state.userId, state.profile, householdId);
    });

  const joinHousehold = (code: string) =>
    run(async () => {
      if (state.phase !== 'household') return;
      const householdId = await account.joinHousehold(code);
      await enterHousehold(state.userId, state.profile, householdId);
    });

  const leaveHousehold = () =>
    run(async () => {
      if (state.phase !== 'ready') return;
      await account.leaveHousehold();
      await resetLocalData();
      const profile = await account.fetchProfile(state.userId);
      if (!profile) throw new AccountError('unknown');
      setState({ phase: 'household', userId: state.userId, profile });
    });

  const signOut = () =>
    run(async () => {
      await resetLocalData();
      current.current = null;
      await account.signOut();
      setState({ phase: 'signedOut' });
    });

  const sendMagicLink = (email: string) => run(() => account.sendMagicLink(email));
  const signInWithGoogle = () => run(() => account.signInWithGoogle());

  return {
    state,
    busy,
    error,
    /** The server's message for an unexpected error, if any. */
    errorDetail,
    clearError: () => setError(null),
    saveProfile,
    updateProfile,
    createHousehold,
    joinHousehold,
    leaveHousehold,
    signOut,
    sendMagicLink,
    signInWithGoogle,
  };
}

export type AccountController = ReturnType<typeof useAccount>;
