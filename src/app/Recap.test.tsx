import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../lib/db/db';
import { getSetting } from '../lib/db/settings';
import type { ShoppingTrip, TripItem } from '../lib/types';
import { useBackOnlineNotice } from '../features/list/useBackOnlineNotice';
import { useSyncState } from '../store/sync';
import { useUi } from '../store/ui';
import { resetDb } from '../test/db';
import { App } from './App';

beforeEach(resetDb);

const item = (name: string, by: string, fields: Partial<TripItem> = {}): TripItem => ({
  name,
  quantity: 1,
  unit: 'unit',
  department: 'dairy',
  addedBy: by,
  ...fields,
});

describe('the year recap', () => {
  it('says how it is built when there is nothing to sum up yet', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('הפתק ריק — מה צריך?');
    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'סיכום השנה ✨' }));
    const sheet = await screen.findByRole('dialog', { name: 'סיכום השנה' });
    expect(within(sheet).getByText(/עוד אין מה לסכם/)).toBeInTheDocument();
  });

  it('sums up the archive: top product, shopping day, favorite department, the elusive one', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('הפתק ריק — מה צריך?');
    const me = (await getSetting('me')).id;
    const year = new Date().getFullYear();
    // Three Fridays of the same month.
    const fridays = [1, 2, 3].map((week) => {
      const date = new Date(year, 0, 1, 18);
      date.setDate(date.getDate() + ((5 - date.getDay() + 7) % 7) + (week - 1) * 7);
      return date.getTime();
    });
    const trips: ShoppingTrip[] = fridays.map((finishedAt, i) => ({
      id: `t${i}`,
      listId: 'x',
      listName: 'סופר',
      finishedAt,
      finishedBy: me,
      bought: [
        item('חלב', me),
        ...(i > 0
          ? [item('עגבניות', me, { department: 'produce', unit: 'kg', quantity: 1.5 })]
          : []),
      ],
      missing: i > 0 ? [item('קוטג׳', me)] : [],
    }));
    await db.trips.bulkAdd(trips);

    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'סיכום השנה ✨' }));
    const sheet = await screen.findByRole('dialog', { name: 'סיכום השנה' });
    await waitFor(() => expect(sheet).toHaveTextContent(`${year} ברשימה`));
    expect(sheet).toHaveTextContent('3 קניות');
    expect(within(sheet).getByText('נקנה ב-3 קניות')).toBeInTheDocument();
    expect(within(sheet).getByText('יום שישי')).toBeInTheDocument();
    expect(within(sheet).getByText('מוצרי חלב')).toBeInTheDocument();
    expect(within(sheet).getByText('קוטג׳')).toBeInTheDocument();
    expect(within(sheet).getByText('היה חסר בסופר 2 פעמים')).toBeInTheDocument();
    expect(sheet).toHaveTextContent('3 ק"ג'); // 2 × 1.5 kg of tomatoes
    // One person: no family champions.
    expect(within(sheet).queryByText('אלופי המשפחה')).not.toBeInTheDocument();

    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await user.click(within(sheet).getByRole('button', { name: 'שליחת הסיכום בוואטסאפ' }));
    const text = decodeURIComponent(String(open.mock.calls[0]?.[0]).split('text=')[1] ?? '');
    expect(text).toContain(`סיכום ${year} ברשימה`);
    expect(text).toContain('המוצר של השנה: חלב');
    open.mockRestore();
  });
});

describe('back online', () => {
  afterEach(() => {
    useSyncState.getState().reset();
    useUi.setState({ snackbar: null });
  });

  it('says what went out once the network is back', () => {
    renderHook(() => useBackOnlineNotice(true));
    act(() => useSyncState.getState().setStatus('offline', 2));
    act(() => useSyncState.getState().setStatus('offline', 3));
    expect(useUi.getState().snackbar).toBeNull();
    act(() => useSyncState.getState().setStatus('syncing', 3));
    act(() => useSyncState.getState().setStatus('synced', 0));
    expect(useUi.getState().snackbar?.message).toBe('הרשת חזרה ✓ 3 שינויים נשלחו למשפחה');
  });

  it('stays quiet when nothing was waiting', () => {
    renderHook(() => useBackOnlineNotice(true));
    act(() => useSyncState.getState().setStatus('offline', 0));
    act(() => useSyncState.getState().setStatus('synced', 0));
    expect(useUi.getState().snackbar).toBeNull();
  });
});
