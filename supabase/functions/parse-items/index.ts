// Supabase Edge Function (Deno): POST { text } -> { items: [{ name, quantity, unit, department }] }
// Called by the app only for text the local parser was unsure about, and only when online.
// Secrets: `npx supabase secrets set ANTHROPIC_API_KEY=...` (never in the repo or the client).
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import {
  checkQuota,
  handleParseItems,
  ModelOutputSchema,
  SYSTEM_PROMPT,
  type CallModel,
} from '../_shared/parse-items-core.ts';

const MODEL = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-haiku-5-5';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const client = new Anthropic({
  apiKey: Deno.env.get('ANTHROPIC_API_KEY'),
  maxRetries: 1,
  timeout: 8_000,
});

const callModel: CallModel = async (text) => {
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 2048,
    // A short extraction: low effort keeps it fast and cheap.
    output_config: { effort: 'low', format: zodOutputFormat(ModelOutputSchema) },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: text }],
  });
  if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
    throw new Error(`stopped: ${response.stop_reason}`);
  }
  return response.parsed_output;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') {
    return Response.json({ error: 'method_not_allowed' }, { status: 405, headers: CORS_HEADERS });
  }

  // Signed-in users only, within an hourly quota (supabase/migrations/*_security.sql).
  const quota = await checkQuota(
    req.headers.get('Authorization'),
    {
      supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
      anonKey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    },
    fetch,
  );
  if (quota !== 'ok') {
    const status = quota === 'quota' ? 429 : 401;
    return Response.json({ error: quota }, { status, headers: CORS_HEADERS });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = null;
  }

  const result = await handleParseItems(body, callModel);
  if (result.status >= 500) console.error('parse-items failed', result.body);
  return Response.json(result.body, { status: result.status, headers: CORS_HEADERS });
});
