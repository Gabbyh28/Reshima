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

async function addItem(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('שם המוצר'), name);
  await user.click(screen.getByRole('button', { name: 'הוספה' }));
  await screen.findByRole('button', { name: new RegExp(`^${name}`) });
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'תפריט' }));
  await user.click(await screen.findByRole('button', { name: 'הגדרות ועיצוב' }));
  return screen.findByRole('dialog', { name: 'הגדרות ועיצוב' });
}

const root = document.documentElement;

describe('looks and reading', () => {
  it('switches the paper, the text size and the handwriting at once', async () => {
    const user = await setup();
    expect(root.dataset.theme).toBe('classic');
    const sheet = await openSettings(user);

    await user.click(within(sheet).getByRole('radio', { name: 'לוח גיר' }));
    await waitFor(() => expect(root.dataset.theme).toBe('chalk'));
    expect(root.style.getPropertyValue('--paper')).toBe('#23382e');
    expect(root.dataset.pattern).toBe('plain');

    await user.click(within(sheet).getByRole('radio', { name: 'גדול מאוד' }));
    await waitFor(() => expect(root.style.getPropertyValue('--text-scale')).toBe('1.3'));
    await user.click(within(sheet).getByLabelText(/כתב קריא/));
    await waitFor(() => expect(root.style.getPropertyValue('--font-hand')).toBe('var(--font-ui)'));

    // Back to automatic: the classic paper by day.
    await user.click(within(sheet).getByRole('radio', { name: /אוטומטי/ }));
    await waitFor(() => expect(root.dataset.theme).toBe('classic'));
  });

  it('saves my name and ink on this phone, and my rows are written in it', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    const sheet = await openSettings(user);
    const name = within(sheet).getByLabelText('איך קוראים לך?');
    await user.clear(name);
    await user.type(name, 'דנה');
    await user.click(within(sheet).getByRole('radio', { name: 'ירוק' }));
    await user.click(within(sheet).getByRole('button', { name: 'שמירה' }));
    expect(await screen.findByText('נשמר')).toBeInTheDocument();
    const me = await db.settings.get('me');
    expect(me?.value).toMatchObject({ name: 'דנה', ink: 'var(--ink-green)' });
    await waitFor(() =>
      expect(screen.getByText('חלב').closest('li')?.style.getPropertyValue('--ink')).toBe(
        'var(--ink-green)',
      ),
    );
  });
});

describe('at the store', () => {
  it('keeps the screen on, folds what was bought, and lets go when leaving', async () => {
    const release = vi.fn(async () => undefined);
    const request = vi.fn(async () => ({ release }));
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

    const user = await setup();
    await addItem(user, 'חלב');
    await addItem(user, 'גבינה');
    await user.click(screen.getByRole('button', { name: 'אני בסופר 🛒' }));
    expect(await screen.findByText('מצב קנייה · המסך נשאר דולק')).toBeInTheDocument();
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));

    await user.click(screen.getByRole('button', { name: /^חלב/ }));
    const folded = await screen.findByRole('button', { name: /מוצר אחד במוצרי חלב כבר נקנו/ });
    await waitFor(() => expect(screen.queryByRole('button', { name: /^חלב/ })).toBeNull());
    expect(screen.getByRole('button', { name: /^גבינה/ })).toBeInTheDocument();

    await user.click(folded);
    expect(await screen.findByRole('button', { name: /^חלב/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'יציאה ממצב קנייה בלי לסיים' }));
    await waitFor(() => expect(release).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'אני בסופר 🛒' })).toBeInTheDocument();
  });

  it('"done" shows the summary, then archives the trip and ends shopping mode', async () => {
    const user = await setup();
    await addItem(user, 'חלב');
    await addItem(user, 'אורז');
    await addItem(user, 'לחם');
    await user.click(screen.getByRole('button', { name: 'אני בסופר 🛒' }));
    await user.click(screen.getByRole('button', { name: /^חלב/ }));
    await waitFor(async () =>
      expect((await db.items.toArray()).find((i) => i.name === 'חלב')?.status).toBe('bought'),
    );
    const rice = (await db.items.toArray()).find((i) => i.name === 'אורז');
    if (rice) await db.items.update(rice.id, { status: 'missing' });

    await user.click(screen.getByRole('button', { name: 'סיימתי' }));
    const summary = await screen.findByRole('dialog', { name: 'סיום קנייה' });
    expect(within(summary).getByRole('heading', { name: 'נקנה' }).nextSibling).toHaveTextContent(
      'חלב',
    );
    expect(
      within(summary).getByRole('heading', { name: 'היה חסר, נשאר לפעם הבאה' }).nextSibling,
    ).toHaveTextContent('אורז');
    expect(
      within(summary).getByRole('heading', { name: 'עוד לא סומן, נשאר בפתק' }).nextSibling,
    ).toHaveTextContent('לחם');

    await user.click(within(summary).getByRole('button', { name: 'לתלוש את הדף ולשמור בארכיון' }));
    expect(await screen.findByText('הפתק נשמר בארכיון')).toBeInTheDocument();
    expect(await db.trips.count()).toBe(1);
    expect(await screen.findByRole('button', { name: 'אני בסופר 🛒' })).toBeInTheDocument();
  });
});
