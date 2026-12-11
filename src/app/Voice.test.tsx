import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setAiAccessToken } from '../lib/ai/refine';
import { db } from '../lib/db/db';
import { parseItems } from '../lib/parser';
import { resetDb } from '../test/db';
import { FakeRecognition } from '../test/fakeSpeech';
import { App } from './App';

interface SpeechWindow {
  SpeechRecognition?: unknown;
}

beforeEach(async () => {
  await resetDb();
  FakeRecognition.reset();
  (window as SpeechWindow).SpeechRecognition = FakeRecognition;
});

afterEach(() => {
  setAiAccessToken(undefined);
  delete (window as SpeechWindow).SpeechRecognition;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function setup() {
  const user = userEvent.setup();
  render(<App services={null} />);
  await screen.findByText('הפתק ריק — מה צריך?');
  return user;
}

const recognition = () => {
  const fake = FakeRecognition.last;
  if (!fake) throw new Error('not listening');
  return fake;
};

describe('adding by voice', () => {
  it('listens, shows the live transcript, and confirms before adding', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'הוספה בקול' }));

    const sheet = await screen.findByRole('dialog', { name: 'הוספה בקול' });
    expect(within(sheet).getByText('מקשיבים…')).toBeInTheDocument();
    expect(recognition().lang).toBe('he-IL');

    act(() => recognition().hear('שני ליטר חלב', false));
    expect(within(sheet).getByText('שני ליטר חלב')).toBeInTheDocument();
    act(() => recognition().hear('שני ליטר חלב שלושה מלפפונים וקילו עגבניות'));

    await user.click(within(sheet).getByRole('button', { name: 'סיימתי' }));
    expect(recognition().stopped).toBe(true);
    act(() => recognition().finish());

    const confirm = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    expect(
      within(confirm).getByText('שמעתי: „שני ליטר חלב שלושה מלפפונים וקילו עגבניות”'),
    ).toBeInTheDocument();
    expect(within(confirm).getByLabelText('שם המוצר בשורה 1')).toHaveValue('חלב');
    expect(within(confirm).getByLabelText('שם המוצר בשורה 2')).toHaveValue('מלפפון');
    expect(within(confirm).getByLabelText('שם המוצר בשורה 3')).toHaveValue('עגבניות');

    await user.click(within(confirm).getByRole('button', { name: 'הוסף הכול (3)' }));
    await waitFor(async () => expect(await db.items.count()).toBe(3));
    expect(await db.items.filter((item) => item.name === 'מלפפון').first()).toMatchObject({
      quantity: 3,
      unit: 'unit',
      department: 'produce',
    });
  });

  it('cancelling drops what was heard', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'הוספה בקול' }));
    const sheet = await screen.findByRole('dialog', { name: 'הוספה בקול' });
    act(() => recognition().hear('חלב'));
    await user.click(within(sheet).getByRole('button', { name: 'ביטול' }));

    expect(recognition().aborted).toBe(true);
    act(() => recognition().finish());
    await waitFor(() => expect(sheet).not.toHaveAttribute('open'));
    expect(screen.queryByRole('dialog', { name: 'מה הבנתי' })).not.toBeInTheDocument();
    expect(await db.items.count()).toBe(0);
  });

  it('explains a blocked microphone and can try again', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'הוספה בקול' }));
    act(() => {
      recognition().fail('not-allowed');
      recognition().finish();
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('אין הרשאה למיקרופון');

    const first = recognition();
    await user.click(screen.getByRole('button', { name: 'לנסות שוב' }));
    expect(recognition()).not.toBe(first);
    expect(await screen.findByText('מקשיבים…')).toBeInTheDocument();
  });

  it('says when nothing was heard', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'הוספה בקול' }));
    act(() => recognition().finish());
    expect(await screen.findByRole('alert')).toHaveTextContent('לא שמעתי כלום');
  });

  it('explains when the browser cannot listen', async () => {
    delete (window as SpeechWindow).SpeechRecognition;
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'הוספה בקול' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('הדפדפן הזה לא תומך בהקלטה');
    expect(screen.queryByRole('button', { name: 'לנסות שוב' })).not.toBeInTheDocument();
  });

  it('shows the mic only while the input is empty', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'ח');
    expect(screen.queryByRole('button', { name: 'הוספה בקול' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'הוספה' })).toBeInTheDocument();
  });
});

describe('the AI layer', () => {
  const vague = 'משהו מאוד ארוך שאין לי מושג מה הוא';

  it('asks the Edge Function only for unclear text, and shows its answer to confirm', async () => {
    // A signed-in user (the Supabase services register this).
    setAiAccessToken(async () => 'user-token');
    expect(parseItems(vague).needsReview).toBe(true);
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-anon-key');
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        items: [
          { name: 'חלה', quantity: 2, unit: 'unit', department: 'bakery' },
          { name: 'יין', quantity: 1, unit: 'unit', department: 'drinks' },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), `${vague}{Enter}`);

    const confirm = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    expect(within(confirm).getByLabelText('שם המוצר בשורה 1')).toHaveValue('חלה');
    expect(within(confirm).getByLabelText('שם המוצר בשורה 2')).toHaveValue('יין');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.supabase.co/functions/v1/parse-items',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('keeps the local result when the Edge Function fails', async () => {
    setAiAccessToken(async () => 'user-token');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'public-anon-key');
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline')));
    const local = parseItems(vague).items;

    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), `${vague}{Enter}`);
    const confirm = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    expect(within(confirm).getByLabelText('שם המוצר בשורה 1')).toHaveValue(local[0]?.name);
  });
});
