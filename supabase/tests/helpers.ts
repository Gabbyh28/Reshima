import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** The local stack started with `npx supabase start` (fixed demo keys, safe to commit). */
export const LOCAL_URL = process.env.SUPABASE_TEST_URL ?? 'http://127.0.0.1:54321';
export const LOCAL_ANON_KEY =
  process.env.SUPABASE_TEST_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
export const LOCAL_SERVICE_KEY =
  process.env.SUPABASE_TEST_SERVICE_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export const admin = () => createClient(LOCAL_URL, LOCAL_SERVICE_KEY, options);

export interface TestUser {
  id: string;
  email: string;
  password: string;
  client: SupabaseClient;
}

/** A fresh confirmed user, signed in, with a profile (no household yet). */
export async function createUser(name: string, ink = 'blue'): Promise<TestUser> {
  const email = `${name}-${crypto.randomUUID().slice(0, 8)}@example.test`;
  const password = `pw-${crypto.randomUUID()}`;
  const created = await admin().auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const client = createClient(LOCAL_URL, LOCAL_ANON_KEY, options);
  const signedIn = await client.auth.signInWithPassword({ email, password });
  if (signedIn.error) throw signedIn.error;
  const id = created.data.user.id;
  const profile = await client.from('profiles').insert({ id, display_name: name, ink_color: ink });
  if (profile.error) throw profile.error;
  return { id, email, password, client };
}

export async function isLocalStackUp(): Promise<boolean> {
  try {
    const response = await fetch(`${LOCAL_URL}/auth/v1/health`, {
      headers: { apikey: LOCAL_ANON_KEY },
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}
