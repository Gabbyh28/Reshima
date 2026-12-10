import type { Session } from '@supabase/supabase-js';
import { z } from 'zod';
import { authReturnUrl, closeExternal, openExternal } from '../platform/deepLinks';
import { isNative } from '../platform/native';
import { INK_IDS, type InkId } from '../types';
import type { Supabase } from './client';

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string(),
  ink_color: z.enum(INK_IDS),
  household_id: z.string().uuid().nullable(),
});
export type Profile = z.infer<typeof ProfileSchema>;

/** Why an account action failed, in terms the UI can explain. */
export type AccountErrorCode = 'offline' | 'invalidCode' | 'invalidEmail' | 'unknown';

export class AccountError extends Error {
  constructor(readonly code: AccountErrorCode) {
    super(code);
    this.name = 'AccountError';
  }
}

function fail(error: { message?: string | undefined } | null): never {
  const message = error?.message ?? '';
  if (/fetch|network/i.test(message)) throw new AccountError('offline');
  throw new AccountError('unknown');
}

/**
 * Where auth redirects come back to: this page, without the query (and its invite code); inside
 * the app, the website's hand-off page, which Android (or the page itself) hands to the app.
 */
const returnUrl = () =>
  isNative() ? authReturnUrl() : `${window.location.origin}${window.location.pathname}`;

export function createAccountApi(supabase: Supabase) {
  return {
    async getSession(): Promise<Session | null> {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },

    onSessionChange(listener: (session: Session | null) => void): () => void {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => listener(session));
      return () => data.subscription.unsubscribe();
    },

    async signInWithGoogle(): Promise<void> {
      // In the app, Google's page opens in the system browser and comes back by deep link.
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: returnUrl(), skipBrowserRedirect: isNative() },
      });
      if (error) fail(error);
      if (isNative() && data.url) await openExternal(data.url);
    },

    /** The app was opened by the sign-in link: trade its code for a session. */
    async completeRedirect(url: URL): Promise<void> {
      await closeExternal();
      const code = url.searchParams.get('code');
      if (!code) {
        if (url.searchParams.has('error')) throw new AccountError('unknown');
        return;
      }
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) fail(error);
    },

    async sendMagicLink(email: string): Promise<void> {
      if (!z.string().email().safeParse(email.trim()).success)
        throw new AccountError('invalidEmail');
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: returnUrl() },
      });
      if (error) fail(error);
    },

    async signOut(): Promise<void> {
      await supabase.auth.signOut();
    },

    async fetchProfile(userId: string): Promise<Profile | null> {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, ink_color, household_id')
        .eq('id', userId)
        .maybeSingle();
      if (error) fail(error);
      if (!data) return null;
      const parsed = ProfileSchema.safeParse(data);
      if (!parsed.success) throw new AccountError('unknown');
      return parsed.data;
    },

    async saveProfile(userId: string, name: string, ink: InkId, exists: boolean): Promise<void> {
      const fields = { display_name: name.trim(), ink_color: ink };
      const { error } = exists
        ? await supabase.from('profiles').update(fields).eq('id', userId)
        : await supabase.from('profiles').insert({ id: userId, ...fields });
      if (error) fail(error);
    },

    async createHousehold(): Promise<string> {
      const { data, error } = await supabase.rpc('create_household', {});
      if (error) fail(error);
      return z.string().uuid().parse(data);
    },

    async joinHousehold(code: string): Promise<string> {
      const { data, error } = await supabase.rpc('join_household', { invite_code: code });
      if (error) {
        if (error.code === 'P0002') throw new AccountError('invalidCode');
        fail(error);
      }
      return z.string().uuid().parse(data);
    },

    async createInvite(): Promise<string> {
      const { data, error } = await supabase.rpc('create_invite');
      if (error) fail(error);
      return z.string().parse(data);
    },

    async leaveHousehold(): Promise<void> {
      const { error } = await supabase.rpc('leave_household');
      if (error) fail(error);
    },
  };
}

export type AccountApi = ReturnType<typeof createAccountApi>;
