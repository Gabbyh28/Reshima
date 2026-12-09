import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from './config';
import type { Database } from './database.types';

export type Supabase = SupabaseClient<Database>;

let client: Supabase | null | undefined;

/** The one Supabase client (or `null` when not configured). Only code in lib/ may call this. */
export function getSupabase(): Supabase | null {
  if (client === undefined) {
    const config = supabaseConfig();
    client = config
      ? createClient<Database>(config.url, config.anonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: 'pkce',
          },
        })
      : null;
  }
  return client;
}
