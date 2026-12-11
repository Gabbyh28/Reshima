import { parseItems } from '../parser';
import {
  aiConfigFromEnv,
  refineItems,
  setAiAccessToken,
  shouldAskAi,
  type AiConfig,
} from './refine';

const config: AiConfig = {
  endpoint: 'https://example.test/functions/v1/parse-items',
  anonKey: 'anon',
};
const online = () => true;

/** A local result that needs review, whatever the parser thinks of the text. */
const doubtful = (text: string) => ({ ...parseItems(text), needsReview: true });

const respond = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('aiConfigFromEnv', () => {
  it('is undefined until Supabase is configured', () => {
    expect(aiConfigFromEnv({})).toBeUndefined();
    expect(aiConfigFromEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBeUndefined();
  });

  it('builds the function URL', () => {
    expect(
      aiConfigFromEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co/', VITE_SUPABASE_ANON_KEY: 'k' }),
    ).toEqual({ endpoint: 'https://x.supabase.co/functions/v1/parse-items', anonKey: 'k' });
  });
});

describe('refineItems', () => {
  // A signed-in user (the services register this at start-up).
  beforeEach(() => setAiAccessToken(async () => 'user-token'));
  afterEach(() => setAiAccessToken(undefined));

  it("asks only for a signed-in user, with that user's token", async () => {
    const fetchImpl = respond({ items: [{ name: 'חלב', quantity: 1, unit: 'unit' }] });
    const local = doubtful('משהו');
    await refineItems('משהו', local, { config, fetchImpl, isOnline: online });
    expect(new Headers(fetchImpl.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer user-token',
    );

    setAiAccessToken(undefined);
    expect(shouldAskAi(local, { config, isOnline: online })).toBe(false);
    const signedOut = respond({ items: [] });
    const result = await refineItems('משהו', local, {
      config,
      fetchImpl: signedOut,
      isOnline: online,
    });
    expect(result.source).toBe('local');
    expect(signedOut).not.toHaveBeenCalled();
  });

  it('does not call the network when the local parse is clear', async () => {
    const fetchImpl = respond({ items: [] });
    const local = parseItems('2 חלב');
    expect(local.needsReview).toBe(false);
    const result = await refineItems('2 חלב', local, { config, fetchImpl, isOnline: online });
    expect(result).toEqual({ items: local.items, source: 'local' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('stays local when offline or not configured', async () => {
    const fetchImpl = respond({ items: [] });
    const local = doubtful('משהו');
    expect(shouldAskAi(local, { config, isOnline: () => false })).toBe(false);
    await refineItems('משהו', local, { config, fetchImpl, isOnline: () => false });
    await refineItems('משהו', local, { fetchImpl, isOnline: online });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends the text and uses the validated answer', async () => {
    const fetchImpl = respond({
      items: [
        { name: 'עגבנייה', quantity: 1.5, unit: 'kg', department: 'other' },
        { name: 'אבקת סומסום', quantity: 1, unit: 'pack', department: 'dryGoods' },
      ],
    });
    const result = await refineItems('קילו וחצי עגבניות ושומשום', doubtful('x'), {
      config,
      fetchImpl,
      isOnline: online,
    });

    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(config.endpoint);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ text: 'קילו וחצי עגבניות ושומשום' });
    expect(new Headers(init?.headers).get('apikey')).toBe('anon');

    expect(result.source).toBe('ai');
    expect(result.items).toEqual([
      // Our dictionary knows tomatoes better than the model's guess.
      expect.objectContaining({
        name: 'עגבנייה',
        quantity: 1.5,
        unit: 'kg',
        department: 'produce',
      }),
      expect.objectContaining({ name: 'אבקת סומסום', department: 'dryGoods', confidence: 0.9 }),
    ]);
  });

  it.each([
    ['an HTTP error', respond({ error: 'model_unavailable' }, 502)],
    ['an invalid unit', respond({ items: [{ name: 'חלב', quantity: 1, unit: 'cup' }] })],
    ['a negative quantity', respond({ items: [{ name: 'חלב', quantity: -1, unit: 'unit' }] })],
    ['an empty list', respond({ items: [] })],
    ['not JSON', vi.fn<typeof fetch>().mockResolvedValue(new Response('oops'))],
    ['a network failure', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))],
  ])('falls back to the local parse on %s', async (_, fetchImpl) => {
    const local = doubtful('שני חלב');
    const result = await refineItems('שני חלב', local, { config, fetchImpl, isOnline: online });
    expect(result).toEqual({ items: local.items, source: 'local' });
  });

  it('gives up after the timeout', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('', 'AbortError')));
        }),
    );
    const local = doubtful('חלב');
    const result = await refineItems('חלב', local, {
      config,
      fetchImpl,
      isOnline: online,
      timeoutMs: 10,
    });
    expect(result.source).toBe('local');
  });
});
