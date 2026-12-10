import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../lib/db/db';
import { resetDb } from '../test/db';
import { App } from './App';

beforeEach(resetDb);

async function setup() {
  const user = userEvent.setup();
  render(<App services={null} />);
  await screen.findByText('הפתק ריק — מה צריך?');
  return user;
}

const composer = () => screen.getByLabelText('שם המוצר');

async function moveToDryGoods(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(
    await screen.findByRole('button', { name: new RegExp(`לערוך כמות ופרטים של ${name}`) }),
  );
  const editor = await screen.findByRole('dialog', { name: 'עריכת פריט' });
  expect(within(editor).getByText(/נזכור את המחלקה הזאת/)).toBeInTheDocument();
  await user.selectOptions(within(editor).getByLabelText('מחלקה'), 'יבשים');
  await user.click(within(editor).getByRole('button', { name: 'שמירה' }));
  expect(await screen.findByText(`מעכשיו ${name} ייכתב תמיד ביבשים`)).toBeInTheDocument();
}

describe('a department corrected by hand is remembered', () => {
  it('for the next time the product is written, alone or in a sentence', async () => {
    const user = await setup();
    await user.type(composer(), 'במבה{Enter}');
    expect(await screen.findByRole('region', { name: 'חטיפים ומתוקים' })).toBeInTheDocument();
    await moveToDryGoods(user, 'במבה');
    await waitFor(() =>
      expect(within(screen.getByRole('region', { name: 'יבשים' })).getByText('במבה')).toBeVisible(),
    );

    // Gone from the list, then written again in a sentence: straight to the right department.
    const item = (await db.items.toArray())[0];
    if (item) await db.items.delete(item.id);
    await user.type(composer(), 'במבה וחלב');
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    const sheet = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    await waitFor(() =>
      expect(within(sheet).getByLabelText('מחלקה של במבה')).toHaveValue('dryGoods'),
    );
    await user.click(within(sheet).getByRole('button', { name: 'הוסף הכול (2)' }));
    await waitFor(() =>
      expect(within(screen.getByRole('region', { name: 'יבשים' })).getByText('במבה')).toBeVisible(),
    );
  });

  it('when a row is renamed on the "what I understood" screen', async () => {
    const user = await setup();
    await user.type(composer(), 'במבה{Enter}');
    await moveToDryGoods(user, 'במבה');

    await user.type(composer(), 'לחם וחלב');
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    const sheet = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    const name = within(sheet).getByLabelText('שם המוצר בשורה 1');
    await user.clear(name);
    await user.type(name, 'במבה');
    await waitFor(() =>
      expect(within(sheet).getByLabelText('מחלקה של במבה')).toHaveValue('dryGoods'),
    );
  });

  it('when copying from an old note made before the correction', async () => {
    const user = await setup();
    await user.type(composer(), 'במבה{Enter}');
    await user.click(await screen.findByRole('button', { name: /^במבה/ }));
    await waitFor(async () => expect((await db.items.toArray())[0]?.status).toBe('bought'));
    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'סיום קנייה' }));
    await user.click(await screen.findByRole('button', { name: 'לתלוש את הדף ולשמור בארכיון' }));
    await screen.findByText('הפתק נשמר בארכיון');

    // A new note: write it again and correct it.
    await user.type(composer(), 'במבה{Enter}');
    await moveToDryGoods(user, 'במבה');
    const item = (await db.items.toArray())[0];
    if (item) await db.items.delete(item.id);

    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'ארכיון' }));
    const archive = await screen.findByRole('dialog', { name: 'ארכיון' });
    await user.click(within(archive).getByRole('button', { name: /^רשימה ראשית/ }));
    await user.click(within(archive).getByRole('checkbox', { name: /במבה/ }));
    await user.click(within(archive).getByRole('button', { name: 'להעתיק מוצר אחד לפתק' }));
    await waitFor(async () => expect((await db.items.toArray())[0]?.department).toBe('dryGoods'));
  });
});
