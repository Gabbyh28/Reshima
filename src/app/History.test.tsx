import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../lib/db/db';
import { DAY_MS } from '../lib/suggest/due';
import type { ProductMemory } from '../lib/types';
import { resetDb } from '../test/db';
import { App } from './App';

beforeEach(resetDb);

async function setup(memories: ProductMemory[] = []) {
  await db.productMemory.bulkPut(memories);
  const user = userEvent.setup();
  render(<App services={null} />);
  await screen.findByText('הפתק ריק — מה צריך?');
  return user;
}

const remembered = (key: string, fields: Partial<ProductMemory> = {}): ProductMemory => ({
  key,
  displayName: key,
  timesAdded: 3,
  lastAddedAt: Date.now() - DAY_MS,
  ...fields,
});

async function addItem(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('שם המוצר'), name);
  await user.click(screen.getByRole('button', { name: 'הוספה' }));
  await screen.findByRole('button', { name: new RegExp(`^${name}`) });
}

async function openMenu(user: ReturnType<typeof userEvent.setup>, entry: string) {
  await user.click(screen.getByRole('button', { name: 'תפריט' }));
  const menu = await screen.findByRole('dialog', { name: 'תפריט' });
  await user.click(within(menu).getByRole('button', { name: entry }));
}

describe('autocomplete', () => {
  it('offers products written before as the user types, and writes one with a tap', async () => {
    const user = await setup([
      remembered('חלב', { timesAdded: 12, unit: 'liter' }),
      remembered('חלה', { timesAdded: 2 }),
      remembered('לחם'),
    ]);
    await user.type(screen.getByLabelText('שם המוצר'), '2 חל');
    const chips = within(screen.getByRole('list', { name: 'השלמות' }));
    expect(chips.getAllByRole('button').map((b) => b.textContent)).toEqual(['חלב', 'חלה']);

    await user.click(chips.getByRole('button', { name: 'להוסיף חלב' }));
    // The typed amount, in the unit milk is usually bought in.
    expect(
      await screen.findByRole('button', { name: /^2 ליטר\. לערוך כמות ופרטים של חלב/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('שם המוצר')).toHaveValue('');

    // Milk is on the list now, so it is not offered again.
    await user.type(screen.getByLabelText('שם המוצר'), 'חל');
    const again = within(screen.getByRole('list', { name: 'השלמות' }));
    expect(again.getAllByRole('button').map((b) => b.textContent)).toEqual(['חלה']);
  });
});

describe('staples', () => {
  it('stars a product in the editor, and brings the staples back with one tap', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await user.click(screen.getByRole('button', { name: /לערוך כמות ופרטים של חלב/ }));
    const editor = await screen.findByRole('dialog', { name: 'עריכת פריט' });
    await user.click(within(editor).getByLabelText('מוצר קבוע ★'));
    await user.click(within(editor).getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByRole('button', { name: /^חלב, קבוע/ })).toBeInTheDocument();

    // A new week: the note is empty, and the staples come back in one tap.
    await user.click(screen.getByRole('button', { name: /לערוך כמות ופרטים של חלב/ }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'עריכת פריט' })).getByRole('button', {
        name: 'מחיקה',
      }),
    );
    await user.click(await screen.findByRole('button', { name: /להוסיף את הקבועים \(1\)/ }));
    const sheet = await screen.findByRole('dialog', { name: 'הקבועים' });
    expect(within(sheet).getByRole('checkbox', { name: /חלב/ })).toBeChecked();
    await user.click(within(sheet).getByRole('button', { name: 'להוסיף מוצר אחד' }));
    expect(await screen.findByRole('button', { name: /^חלב/ })).toBeInTheDocument();
    expect(await screen.findByText('נוסף מוצר אחד')).toBeInTheDocument();
  });

  it('lists the staples that are already on the note without adding them twice', async () => {
    const user = await setup([
      remembered('חלב', { isStaple: true }),
      remembered('לחם', { isStaple: true, stapleQuantity: 2 }),
    ]);
    await addItem(user, 'חלב');
    await openMenu(user, 'הקבועים');
    const sheet = await screen.findByRole('dialog', { name: 'הקבועים' });
    expect(within(sheet).getByText('כבר בפתק')).toBeInTheDocument();
    expect(within(sheet).getByText("2 יח'")).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'להוסיף מוצר אחד' }));
    await waitFor(async () => expect(await db.items.count()).toBe(2));
  });
});

describe('smart suggestions', () => {
  const weekly = (offset = 0) =>
    [31, 24, 17, 10].map((days) => Date.now() - (days + offset) * DAY_MS);

  it('suggests what is usually bought by now, and adds it with "yes"', async () => {
    const user = await setup([remembered('ביצים', { purchases: weekly(), unit: 'pack' })]);
    const slip = await screen.findByRole('complementary', { name: 'הצעה' });
    expect(slip).toHaveTextContent('בדרך כלל קונים ביצים כל 7 ימים, עברו 10 ימים. להוסיף?');
    await user.click(within(slip).getByRole('button', { name: 'כן' }));
    expect(await screen.findByRole('button', { name: /^ביצים/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^1 חבילה\. לערוך כמות ופרטים של ביצים/ }),
    ).toBeInTheDocument();
    // On the list now: no more suggestion.
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
  });

  it('"not now" snoozes it and "do not suggest" silences it for good', async () => {
    const user = await setup([
      remembered('ביצים', { purchases: weekly(5) }),
      remembered('לחם', { purchases: weekly() }),
    ]);
    let slip = await screen.findByRole('complementary', { name: 'הצעה' });
    expect(slip).toHaveTextContent('ביצים');
    await user.click(within(slip).getByRole('button', { name: 'לא עכשיו' }));
    await waitFor(() =>
      expect(screen.getByRole('complementary', { name: 'הצעה' })).toHaveTextContent('לחם'),
    );
    expect((await db.productMemory.get('ביצים'))?.snoozedUntil).toBeGreaterThan(Date.now());

    slip = screen.getByRole('complementary', { name: 'הצעה' });
    await user.click(within(slip).getByRole('button', { name: 'אל תציע' }));
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull());
    expect((await db.productMemory.get('לחם'))?.neverSuggest).toBe(true);
  });
});

describe('finishing a trip and the archive', () => {
  it('archives the trip, then copies chosen products from the old note', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await addItem(user, 'אורז');
    await user.click(screen.getByRole('button', { name: /^חלב/ }));
    await waitFor(async () =>
      expect((await db.items.toArray()).find((i) => i.name === 'חלב')?.status).toBe('bought'),
    );
    const rice = (await db.items.toArray()).find((i) => i.name === 'אורז');
    if (rice) await db.items.update(rice.id, { status: 'missing' });

    await openMenu(user, 'סיום קנייה');
    const finish = await screen.findByRole('dialog', { name: 'סיום קנייה' });
    expect(finish).toHaveTextContent('נקנה מוצר אחד, ומוצר אחד היה חסר.');
    await user.click(within(finish).getByRole('button', { name: 'לתלוש את הדף ולשמור בארכיון' }));
    expect(await screen.findByText('הפתק נשמר בארכיון')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /^חלב/ })).toBeNull());
    expect((await db.items.toArray()).map((i) => [i.name, i.status])).toEqual([['אורז', 'toBuy']]);

    await openMenu(user, 'ארכיון');
    const archive = await screen.findByRole('dialog', { name: 'ארכיון' });
    await user.click(within(archive).getByRole('button', { name: /^רשימה ראשית/ }));
    expect(within(archive).getByRole('heading', { name: 'נקנה' })).toBeInTheDocument();
    expect(within(archive).getByRole('heading', { name: 'היה חסר' })).toBeInTheDocument();
    await user.click(within(archive).getByRole('checkbox', { name: /חלב/ }));
    await user.click(within(archive).getByRole('button', { name: 'להעתיק מוצר אחד לפתק' }));
    expect(await screen.findByRole('button', { name: /^חלב/ })).toBeInTheDocument();
  });

  it('says so when there is nothing to finish or archive yet', async () => {
    const user = await setup();
    await openMenu(user, 'סיום קנייה');
    expect(await screen.findByText(/עוד לא סימנתם/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await openMenu(user, 'ארכיון');
    expect(await screen.findByText(/הארכיון ריק/)).toBeInTheDocument();
  });
});
