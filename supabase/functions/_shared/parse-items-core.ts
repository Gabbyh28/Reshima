/**
 * The pure part of the `parse-items` Edge Function: request validation, the prompt, and the
 * validation of what the model returned. No Deno and no network here, so Vitest covers it.
 * The unit and department ids mirror `src/lib` (a unit test keeps them in sync).
 */
import { z } from 'zod';

export const UNITS = ['unit', 'kg', 'gram', 'liter', 'pack', 'tray'] as const;

export const DEPARTMENTS = [
  'produce',
  'dairy',
  'meat',
  'fish',
  'bakery',
  'dryGoods',
  'canned',
  'frozen',
  'drinks',
  'snacks',
  'cleaning',
  'hygiene',
  'baby',
  'pets',
  'other',
] as const;

export const MAX_TEXT_LENGTH = 500;
export const MAX_ITEMS = 40;

export const RequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_TEXT_LENGTH),
});

/**
 * What the model must return (sent as the structured-output JSON schema). Kept to plain types:
 * range checks happen in `cleanItems`, after the model has answered.
 */
export const ModelOutputSchema = z.object({
  items: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      unit: z.enum(UNITS),
      department: z.enum(DEPARTMENTS),
    }),
  ),
});

export type ModelOutput = z.infer<typeof ModelOutputSchema>;
export type ParsedAiItem = ModelOutput['items'][number];

export const SYSTEM_PROMPT = `You turn a Hebrew shopping request (often a voice transcript, sometimes with recognition errors) into shopping-list items.

Rules:
- One item per product. Split on "ו", "גם", "ועוד", commas and number words.
- name: the product in Hebrew, singular where natural ("מלפפונים" -> "מלפפון"), but keep names that are normally plural ("עגבניות" is fine, "ביצים" stays "ביצים"). Keep brands as said ("קוקה קולה זירו"). No quantities or units inside the name.
- quantity: a positive number. Hebrew number words in both genders, "חצי" = 0.5, "קילו וחצי" = 1.5 kg, "זוג" = 2. Default 1.
- unit: one of ${UNITS.join(', ')}. "קילו"/"ק\\"ג" -> kg, "גרם" -> gram, "ליטר" -> liter, "חבילה"/"חבילת"/"שקית"/"קופסה"/"בקבוק" -> pack, "מגש"/"תבנית" -> tray, otherwise unit.
- department: the best supermarket department, one of ${DEPARTMENTS.join(', ')}.
- Fix obvious speech-recognition mistakes only when you are confident. Ignore filler words ("תביא", "צריך", "בבקשה", "אה").
- If nothing in the text is a product, return an empty items list.`;

/** Drops unusable rows and clamps the rest: the model is helpful, not trusted. */
export function cleanItems(output: ModelOutput): ParsedAiItem[] {
  return output.items
    .map((item) => ({
      ...item,
      name: item.name.replace(/\s+/g, ' ').trim().slice(0, 60),
      quantity: Math.round(item.quantity * 100) / 100,
    }))
    .filter((item) => item.name.length > 0 && Number.isFinite(item.quantity))
    .filter((item) => item.quantity > 0 && item.quantity <= 999)
    .slice(0, MAX_ITEMS);
}

export interface CoreResponse {
  status: number;
  body: { items: ParsedAiItem[] } | { error: string };
}

/** Asks the model about `text`; resolves to its raw (unvalidated) structured output. */
export type CallModel = (text: string) => Promise<unknown>;

/** Validates the request, calls the model, validates its answer. Never throws. */
export async function handleParseItems(body: unknown, callModel: CallModel): Promise<CoreResponse> {
  const request = RequestSchema.safeParse(body);
  if (!request.success) return { status: 400, body: { error: 'invalid_request' } };

  let raw: unknown;
  try {
    raw = await callModel(request.data.text);
  } catch {
    return { status: 502, body: { error: 'model_unavailable' } };
  }

  const output = ModelOutputSchema.safeParse(raw);
  if (!output.success) return { status: 502, body: { error: 'invalid_model_output' } };
  return { status: 200, body: { items: cleanItems(output.data) } };
}

export type QuotaResult = 'ok' | 'unauthorized' | 'quota';

/** The part of fetch that checkQuota uses (this file is type-checked without DOM types). */
export type QuotaFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/**
 * Only signed-in users, at most 60 calls an hour each: asks the database (use_ai_quota) with the
 * caller's own token. The anon key alone, which every visitor of the website has, is refused.
 */
export async function checkQuota(
  authorization: string | null,
  env: { supabaseUrl: string; anonKey: string },
  fetchImpl: QuotaFetch,
): Promise<QuotaResult> {
  const token = /^Bearer\s+(\S+)$/i.exec(authorization ?? '')?.[1];
  if (!token || token === env.anonKey) return 'unauthorized';
  try {
    const response = await fetchImpl(
      `${env.supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/use_ai_quota`,
      {
        method: 'POST',
        headers: {
          apikey: env.anonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      },
    );
    if (response.status === 401 || response.status === 403) return 'unauthorized';
    if (!response.ok) return 'unauthorized';
    return (await response.json()) === true ? 'ok' : 'quota';
  } catch {
    return 'unauthorized';
  }
}
