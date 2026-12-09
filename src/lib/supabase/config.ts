// No supabase-js here: the main bundle reads this to decide whether to load the backend at all.

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** The public project settings from `.env`; `undefined` means the app runs local-only. */
export function supabaseConfig(
  env: Record<string, unknown> = import.meta.env,
): SupabaseConfig | undefined {
  const url = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;
  if (typeof url !== 'string' || typeof anonKey !== 'string' || !url || !anonKey) return undefined;
  return { url, anonKey };
}
