import { z } from 'zod';
import { classifyProduct } from '../departments/classify';
import { DEPARTMENT_IDS } from '../departments/departments';
import type { ParsedItem, ParseResult } from '../parser';
import { cleanName } from '../text/normalize';
import { UNIT_IDS } from '../types';

/** The Edge Function's answer. Anything else is treated as "no help". */
const ResponseSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        quantity: z.number().positive().max(999),
        unit: z.enum(UNIT_IDS),
        department: z.enum(DEPARTMENT_IDS).optional(),
      }),
    )
    .max(40),
});

/** Items the AI layer produced are trusted like a clear local parse. */
const AI_CONFIDENCE = 0.9;

export const AI_TIMEOUT_MS = 6000;

export interface AiConfig {
  /** Full URL of the `parse-items` function. */
  endpoint: string;
  /** Supabase anon key (public), sent as `apikey`. */
  anonKey: string;
}

/** The signed-in user's access token: the function serves signed-in users only, within a quota. */
export type AccessToken = () => Promise<string | undefined>;

let signedInToken: AccessToken | undefined;

/** Set by the Supabase services at start-up (lib/ai stays free of supabase-js). */
export function setAiAccessToken(token: AccessToken | undefined): void {
  signedInToken = token;
}

/** Reads the public Supabase settings; `undefined` until stage 5 fills in `.env`. */
export function aiConfigFromEnv(
  env: Record<string, unknown> = import.meta.env,
): AiConfig | undefined {
  const url = env.VITE_SUPABASE_URL;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;
  if (typeof url !== 'string' || typeof anonKey !== 'string' || !url || !anonKey) return undefined;
  return { endpoint: `${url.replace(/\/+$/, '')}/functions/v1/parse-items`, anonKey };
}

export interface RefineOptions {
  /** Defaults to the `.env` settings. */
  config?: AiConfig;
  fetchImpl?: typeof fetch;
  isOnline?: () => boolean;
  timeoutMs?: number;
  /** Defaults to the token registered with setAiAccessToken. */
  accessToken?: AccessToken;
}

export type RefineSource = 'local' | 'ai';

export interface RefineResult {
  items: ParsedItem[];
  source: RefineSource;
}

const browserOnline = () => typeof navigator === 'undefined' || navigator.onLine;

/** Whether `text` would be sent to the AI layer at all (used to show a "thinking" state). */
export function shouldAskAi(local: ParseResult, options: RefineOptions = {}): boolean {
  const config = options.config ?? aiConfigFromEnv();
  return (
    local.needsReview &&
    config !== undefined &&
    (options.accessToken ?? signedInToken) !== undefined &&
    (options.isOnline ?? browserOnline)()
  );
}

/**
 * The second opinion: when the local parser was unsure and we are online, ask Claude (through
 * the Edge Function). Any failure, timeout or odd answer keeps the local result, so the confirm
 * screen always has something to show.
 */
export async function refineItems(
  text: string,
  local: ParseResult,
  options: RefineOptions = {},
): Promise<RefineResult> {
  const fallback: RefineResult = { items: local.items, source: 'local' };
  const config = options.config ?? aiConfigFromEnv();
  const isOnline = options.isOnline ?? browserOnline;
  if (!local.needsReview || !config || !isOnline()) return fallback;

  const getToken = options.accessToken ?? signedInToken;
  const token = getToken ? await getToken().catch(() => undefined) : undefined;
  // Not signed in: the function would refuse anyway.
  if (!token) return fallback;

  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? AI_TIMEOUT_MS);
  try {
    const response = await fetchImpl(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const parsed = ResponseSchema.safeParse(await response.json());
    if (!parsed.success || parsed.data.items.length === 0) return fallback;
    return { items: parsed.data.items.map(toParsedItem), source: 'ai' };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

function toParsedItem(item: z.infer<typeof ResponseSchema>['items'][number]): ParsedItem {
  const name = cleanName(item.name);
  return {
    name,
    quantity: item.quantity,
    unit: item.unit,
    // Our curated dictionary wins; the model's guess fills the gaps.
    department: classifyProduct(name) ?? item.department,
    explicitQuantity: true,
    explicitUnit: true,
    confidence: AI_CONFIDENCE,
  };
}
