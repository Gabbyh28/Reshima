import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    expect(screen.getByText(/נשארו/)).toHaveTextContent('נשארו 1');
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
    const tab = await screen.findByRole('button', { name: 'חנות טבע' });
    await waitFor(() => expect(tab).toHaveAttribute('aria-current', 'page'));
  });

  it('reorders departments to match the family supermarket', async () => {
    const user = await setup();
    await addItem(user, 'גזר');
    await addItem(user, 'חלב');
    await screen.findByText('חלב');
    const headings = () =>
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(headings()).toEqual(['ירקות ופירות', 'מוצרי חלב']);

    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'תפריט' })).getByRole('button', {
        name: 'סידור המחלקות',
      }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'סידור המחלקות' });
    await user.click(within(dialog).getByRole('button', { name: 'להזיז את מוצרי חלב למעלה' }));
    await user.click(within(dialog).getByRole('button', { name: 'סיום' }));
    await waitFor(() => expect(headings()).toEqual(['מוצרי חלב', 'ירקות ופירות']));
  });

  it('understands an amount typed with the name and adds it directly', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'שני ליטר חלב');
    expect(screen.getByText('יתווסף:')).toBeInTheDocument();
    // The manual quantity controls step aside while the text has its own amount.
    expect(screen.queryByRole('button', { name: 'להגדיל כמות' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    await waitFor(() => expect(rowOf('חלב')).toHaveTextContent('2 ליטר'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('turns a typed sentence into several rows to confirm, then adds them all', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await screen.findByText('חלב');
    await user.type(screen.getByLabelText('שם המוצר'), '3 מלפפונים 2 חלב, מברג');
    expect(screen.getByText('יתווספו 3:')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'הוספה' }));

    const dialog = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    expect(within(dialog).getByLabelText('שם המוצר בשורה 1')).toHaveValue('מלפפון');
    expect(within(dialog).getByText("כבר בפתק (1 יח'), הכמות תגדל")).toBeInTheDocument();
    // Fix a department by hand and drop nothing.
    await user.selectOptions(within(dialog).getByLabelText('מחלקה של מברג'), 'ניקיון');
    await user.click(within(dialog).getByRole('button', { name: 'הוסף הכול (3)' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await screen.findByText('מלפפון');
    await waitFor(() => expect(rowOf('חלב')).toHaveTextContent("3 יח'"));
    expect(rowOf('מלפפון')).toHaveTextContent("3 יח'");
    expect(rowOf('חלב')).toHaveTextContent("3 יח'");
    expect(within(screen.getByRole('region', { name: 'ניקיון' })).getByText('מברג')).toBeVisible();
    expect(screen.getByLabelText('שם המוצר')).toHaveValue('');
    expect(await db.items.count()).toBe(3);
  });

  it('lets the user remove a row before adding', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'במבה וביסלי');
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    const dialog = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    await user.click(within(dialog).getByRole('button', { name: 'להסיר את ביסלי' }));
    await user.click(within(dialog).getByRole('button', { name: 'הוספה' }));
    await waitFor(() => expect(screen.getByText('במבה')).toBeInTheDocument());
    // The composer's live preview may still show the sentence for a moment.
    await waitFor(() => expect(screen.queryByText('ביסלי')).not.toBeInTheDocument());
  });

  it('says so when it cannot find anything to add', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'בבקשה');
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    expect(
      await screen.findByText('לא הבנתי מה להוסיף. נסו לכתוב את שם המוצר.'),
    ).toBeInTheDocument();
  });

  it('deletes an item with a swipe to the left, and undoes it', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await screen.findByText('חלב');
    const row = rowOf('חלב');
    row.setPointerCapture = () => undefined;
    const swipe = (to: number) => {
      fireEvent.pointerDown(row, { button: 0, pointerId: 1, clientX: 200, clientY: 10 });
      fireEvent.pointerMove(row, { pointerId: 1, clientX: 200 + to / 2, clientY: 10 });
      fireEvent.pointerMove(row, { pointerId: 1, clientX: 200 + to, clientY: 10 });
      fireEvent.pointerUp(row, { pointerId: 1, clientX: 200 + to, clientY: 10 });
    };

    // A right swipe marks it missing; a left swipe deletes it.
    swipe(120);
    await waitFor(() => expect(rowOf('חלב')).toHaveAttribute('data-status', 'missing'));
    swipe(-120);
    await screen.findByText('חלב נמחק');
    await waitFor(() => expect(screen.queryByRole('button', { name: /^חלב/ })).toBeNull());
    expect(await db.items.count()).toBe(0);

    await user.click(screen.getByRole('button', { name: 'ביטול' }));
    expect(await screen.findByRole('button', { name: /^חלב/ })).toBeInTheDocument();
  });

  it('prints the chosen lists by department, leaving out what was bought', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await addItem(user, 'גזר');
    await addItem(user, 'לחם');
    await user.click(await screen.findByRole('button', { name: /^לחם/ }));
    await waitFor(async () =>
      expect((await db.items.toArray()).find((i) => i.name === 'לחם')?.status).toBe('bought'),
    );
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);

    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(screen.getByRole('button', { name: 'הדפסה' }));
    const dialog = await screen.findByRole('dialog', { name: 'הדפסת רשימה' });
    expect(within(dialog).getByLabelText('רשימה ראשית (2 מוצרים)')).toBeChecked();

    const page = within(screen.getByTestId('print-view'));
    expect(page.getByRole('heading', { level: 1, name: 'רשימה ראשית' })).toBeInTheDocument();
    expect(page.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'ירקות ופירות',
      'מוצרי חלב',
      'עוד דברים:',
    ]);
    expect(page.queryByText('לחם')).toBeNull();

    await user.click(within(dialog).getByLabelText('להדפיס גם מה שכבר נקנה'));
    expect(page.getByText('לחם')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'להדפיס' }));
    expect(print).toHaveBeenCalledOnce();

    // Nothing chosen, nothing to print.
    await user.click(within(dialog).getByLabelText(/^רשימה ראשית/));
    expect(within(dialog).getByRole('button', { name: 'להדפיס' })).toBeDisabled();
    print.mockRestore();
  });
});
