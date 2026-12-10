import { render, screen, waitFor, within } from '@testing-library/react';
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

describe('WhatsApp in and out', () => {
  it('splits a list pasted from a WhatsApp message into items to confirm', async () => {
    const user = await setup();
    const pasted = `[10/12/2026, 14:03] אמא: צריך מהסופר:
- חלב 2
- לחם
• עגבניות קילו`;
    await user.click(screen.getByLabelText('שם המוצר'));
    await user.paste(pasted);

    const dialog = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    expect(within(dialog).getByLabelText('שם המוצר בשורה 1')).toHaveValue('חלב');
    expect(within(dialog).getByLabelText('שם המוצר בשורה 2')).toHaveValue('לחם');
    expect(within(dialog).getByLabelText('שם המוצר בשורה 3')).toHaveValue('עגבניות');
    await user.click(within(dialog).getByRole('button', { name: 'הוסף הכול (3)' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.items.count()).toBe(3);
    expect(screen.getByLabelText('שם המוצר')).toHaveValue('');
  });

  it('still adds a single item with Enter', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'חלב{Enter}');
    await screen.findByText('חלב');
    expect(screen.getByLabelText('שם המוצר')).toHaveValue('');
  });

  it('sends what is left to buy as a WhatsApp message', async () => {
    const user = await setup();
    await user.type(screen.getByLabelText('שם המוצר'), 'חלב 2, לחם');
    await user.click(screen.getByRole('button', { name: 'הוספה' }));
    const confirm = await screen.findByRole('dialog', { name: 'מה הבנתי' });
    await user.click(within(confirm).getByRole('button', { name: 'הוסף הכול (2)' }));
    await screen.findByText('לחם');

    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await user.click(screen.getByRole('button', { name: 'תפריט' }));
    await user.click(await screen.findByRole('button', { name: 'שליחת הרשימה בוואטסאפ' }));
    const sheet = await screen.findByRole('dialog', { name: 'שליחת הרשימה' });
    expect(within(sheet).getByText(/• חלב 2/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'שליחה בוואטסאפ' }));

    const url = String(open.mock.calls[0]?.[0]);
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1] ?? '')).toContain('*מוצרי חלב:*\n• חלב 2');
    open.mockRestore();
  });
});
