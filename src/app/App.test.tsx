import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../lib/db/db';
import { resetDb } from '../test/db';
import { App } from './App';

beforeEach(resetDb);

async function setup() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('הפתק ריק — מה צריך?');
  return user;
}

async function addItem(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('שם המוצר'), name);
  await user.click(screen.getByRole('button', { name: 'הוספה' }));
}

const rowOf = (name: string) => {
  const row = screen.getByText(name).closest('li');
  if (!row) throw new Error(`no row for ${name}`);
  return row;
};

describe('the list screen', () => {
  it('starts empty with the default lists', async () => {
    await setup();
    const tabs = within(screen.getByRole('navigation', { name: 'רשימות' }));
    expect(tabs.getByRole('button', { name: 'רשימה ראשית' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(tabs.getByRole('button', { name: 'פארם' })).toBeInTheDocument();
  });

  it('adds an item into the right department and clears the input', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    const dairy = await screen.findByRole('region', { name: 'מוצרי חלב' });
    expect(within(dairy).getByText('חלב')).toBeInTheDocument();
    expect(screen.getByLabelText('שם המוצר')).toHaveValue('');
    expect(screen.getByText('נשארו 1')).toBeInTheDocument();
  });

  it('adds with a chosen quantity and unit', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'עגבניות');
    await user.click(screen.getByRole('radio', { name: 'ק"ג' }));
    await user.click(screen.getByRole('button', { name: 'להגדיל כמות' }));
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    await waitFor(() => expect(rowOf('עגבניות')).toHaveTextContent('1½ ק"ג'));
  });

  it('offers to merge a duplicate instead of adding a second line', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await screen.findByText('חלב');
    await addItem(user, 'חלב');
    const dialog = await screen.findByRole('dialog', { name: 'כבר ברשימה' });
    await user.click(within(dialog).getByRole('button', { name: "להגדיל ל-2 יח'" }));
    await waitFor(() => expect(rowOf('חלב')).toHaveTextContent("2 יח'"));
    expect(await db.items.count()).toBe(1);
  });

  it('marks an item bought with a tap, and back again', async () => {
    const user = await setup();
    await addItem(user, 'במבה');
    const toggle = await screen.findByRole('button', { name: /^במבה/ });
    await user.click(toggle);
    // The strike shows at once; the status is saved when the pen stroke is done.
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('הכול נקנה!')).toBeInTheDocument();
    expect((await db.items.toArray())[0]?.status).toBe('bought');
    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'));
  });

  it('marks an item missing with a long press', async () => {
    const user = await setup();
    await addItem(user, 'אבוקדו');
    const row = rowOf(await screen.findByText('אבוקדו').then((el) => el.textContent ?? ''));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await user.pointer({ keys: '[MouseLeft>]', target: row });
      await act(() => vi.advanceTimersByTimeAsync(600));
      await user.pointer({ keys: '[/MouseLeft]', target: row });
    } finally {
      vi.useRealTimers();
    }
    await waitFor(() => expect(row).toHaveAttribute('data-status', 'missing'));
    expect(row).toHaveTextContent('חסר בחנות');
    // The click that ends a long press must not also mark the item bought.
    expect(row).not.toHaveAttribute('data-status', 'bought');
  });

  it('edits an item, remembers the department, and deletes with undo', async () => {
    const user = await setup();
    await addItem(user, 'מברג');
    await user.click(await screen.findByRole('button', { name: /לערוך כמות ופרטים של מברג/ }));
    const dialog = await screen.findByRole('dialog', { name: 'עריכת פריט' });
    await user.selectOptions(within(dialog).getByLabelText('מחלקה'), 'ניקיון');
    await user.click(within(dialog).getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByRole('region', { name: 'ניקיון' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /לערוך כמות ופרטים של מברג/ }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'עריכת פריט' })).getByRole('button', {
        name: 'מחיקה',
      }),
    );
    await waitFor(() => expect(screen.queryByText('מברג')).not.toBeInTheDocument());
    await user.click(await screen.findByRole('button', { name: 'ביטול' }));
    expect(await screen.findByText('מברג')).toBeInTheDocument();
  });

  it('collapses a department and shows how many are left', async () => {
    const user = await setup();
    await addItem(user, 'גזר');
    await screen.findByText('גזר');
    await user.click(screen.getByRole('button', { name: 'לקפל את ירקות ופירות' }));
    expect(
      await screen.findByRole('button', { name: 'לפתוח את ירקות ופירות (1)' }),
    ).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(screen.queryByText('גזר')).not.toBeInTheDocument());
  });

  it('creates a new list and switches to it', async () => {
    const user = await setup();
    await user.click(screen.getByRole('button', { name: 'רשימה חדשה' }));
    const dialog = await screen.findByRole('dialog', { name: 'רשימה חדשה' });
    await user.type(within(dialog).getByLabelText('שם הרשימה'), 'חנות טבע');
    await user.click(within(dialog).getByRole('button', { name: 'יצירה' }));
    expect(await screen.findByRole('button', { name: 'חנות טבע' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('reorders departments to match the family supermarket', async () => {
    const user = await setup();
    await addItem(user, 'גזר');
    await addItem(user, 'חלב');
    await screen.findByText('חלב');
    const headings = () =>
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(headings()).toEqual(['ירקות ופירות', 'מוצרי חלב']);

    await user.click(screen.getByRole('button', { name: 'סידור המחלקות' }));
    const dialog = await screen.findByRole('dialog', { name: 'סידור המחלקות' });
    await user.click(within(dialog).getByRole('button', { name: 'להזיז את מוצרי חלב למעלה' }));
    await user.click(within(dialog).getByRole('button', { name: 'סיום' }));
    await waitFor(() => expect(headings()).toEqual(['מוצרי חלב', 'ירקות ופירות']));
  });
});
