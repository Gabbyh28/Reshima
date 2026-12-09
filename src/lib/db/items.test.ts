import { resetDb } from '../../test/db';
import { db } from './db';
import {
  addItem,
  addItemsBatch,
  changeQuantity,
  deleteItem,
  findDuplicate,
  increaseQuantity,
  InvalidItemError,
  restoreItem,
  setDepartment,
  setStatus,
  toggleBought,
  toggleMissing,
  updateItemDetails,
  getProductMemory,
} from './items';

const base = { listId: 'L1', quantity: 1, unit: 'unit' as const, addedBy: 'me' };

beforeEach(resetDb);

describe('items repository', () => {
  it('adds an item with a guessed department and a clean name', async () => {
    const item = await addItem({ ...base, name: '  חלב   3% ' });
    expect(item).toMatchObject({ name: 'חלב 3%', department: 'dairy', status: 'toBuy' });
    expect(await db.items.get(item.id)).toEqual(item);
  });

  it('falls back to "other" for unknown products', async () => {
    const item = await addItem({ ...base, name: 'מברג' });
    expect(item.department).toBe('other');
  });

  it('rejects empty names and invalid quantities', async () => {
    await expect(addItem({ ...base, name: '  ' })).rejects.toBeInstanceOf(InvalidItemError);
    await expect(addItem({ ...base, name: 'חלב', quantity: 0 })).rejects.toBeInstanceOf(
      InvalidItemError,
    );
    await expect(addItem({ ...base, name: 'חלב', quantity: NaN })).rejects.toBeInstanceOf(
      InvalidItemError,
    );
  });

  it('remembers a manual department change for the next time', async () => {
    const first = await addItem({ ...base, name: 'מברג' });
    await setDepartment(first.id, 'cleaning');
    const second = await addItem({ ...base, name: 'מברג', listId: 'L2' });
    expect(second.department).toBe('cleaning');
  });

  it('steps quantities by unit and never below the minimum', async () => {
    const kg = await addItem({ ...base, name: 'עגבניות', unit: 'kg' });
    await changeQuantity(kg.id, 1);
    expect((await db.items.get(kg.id))?.quantity).toBe(1.5);
    await changeQuantity(kg.id, -1);
    await changeQuantity(kg.id, -1);
    await changeQuantity(kg.id, -1);
    expect((await db.items.get(kg.id))?.quantity).toBe(0.5);
  });

  it('toggles bought and missing, and a tap on a missing item buys it', async () => {
    const item = await addItem({ ...base, name: 'חלב' });
    expect(await toggleBought(item.id)).toBe('bought');
    expect(await toggleBought(item.id)).toBe('toBuy');
    expect(await toggleMissing(item.id)).toBe('missing');
    expect(await toggleMissing(item.id)).toBe('toBuy');
    await toggleMissing(item.id);
    expect(await toggleBought(item.id)).toBe('bought');
  });

  it('finds duplicates by normalized name, ignoring bought items and other lists', async () => {
    const milk = await addItem({ ...base, name: 'חָלָב' });
    expect((await findDuplicate('L1', 'חלב'))?.id).toBe(milk.id);
    expect(await findDuplicate('L2', 'חלב')).toBeUndefined();
    await setStatus(milk.id, 'bought');
    expect(await findDuplicate('L1', 'חלב')).toBeUndefined();
  });

  it('merges by increasing quantity and bringing a missing item back to the list', async () => {
    const milk = await addItem({ ...base, name: 'חלב', unit: 'liter' });
    await setStatus(milk.id, 'missing');
    await increaseQuantity(milk.id, 2);
    expect(await db.items.get(milk.id)).toMatchObject({ quantity: 3, status: 'toBuy' });
  });

  it('deletes and restores an item (undo)', async () => {
    const item = await addItem({ ...base, name: 'במבה' });
    const deleted = await deleteItem(item.id);
    expect(await db.items.count()).toBe(0);
    if (!deleted) throw new Error('expected the deleted item');
    await restoreItem(deleted);
    expect((await db.items.get(item.id))?.name).toBe('במבה');
  });
});

describe('updateItemDetails', () => {
  beforeEach(resetDb);

  it('saves all fields and remembers a changed department', async () => {
    const item = await addItem({ ...base, name: 'מברג' });
    await updateItemDetails(item.id, {
      name: 'מברג קטן',
      quantity: 2,
      unit: 'pack',
      department: 'cleaning',
      status: 'missing',
    });
    expect(await db.items.get(item.id)).toMatchObject({
      name: 'מברג קטן',
      quantity: 2,
      unit: 'pack',
      department: 'cleaning',
      status: 'missing',
    });
    expect((await addItem({ ...base, name: 'מברג קטן' })).department).toBe('cleaning');
  });

  it('remembers the last unit a product was added with', async () => {
    await addItem({ ...base, name: 'חלב', unit: 'liter' });
    expect((await getProductMemory('חָלָב'))?.unit).toBe('liter');
  });
});

describe('addItemsBatch', () => {
  beforeEach(resetDb);

  it('adds new items and merges same-unit duplicates, in order', async () => {
    await addItem({ ...base, name: 'חלב', unit: 'liter' });
    const result = await addItemsBatch('L1', 'me', [
      { name: 'חלב', quantity: 2, unit: 'liter', department: 'dairy', rememberDepartment: false },
      {
        name: 'מלפפון',
        quantity: 3,
        unit: 'unit',
        department: 'produce',
        rememberDepartment: false,
      },
      {
        name: 'מלפפון',
        quantity: 1,
        unit: 'unit',
        department: 'produce',
        rememberDepartment: false,
      },
    ]);
    expect(result).toEqual({ added: 1, merged: 2, departments: ['dairy', 'produce', 'produce'] });
    const items = await db.items.toArray();
    expect(items.map((i) => [i.name, i.quantity])).toEqual(
      expect.arrayContaining([
        ['חלב', 3],
        ['מלפפון', 4],
      ]),
    );
    expect(items).toHaveLength(2);
  });

  it('adds a second line when the unit differs', async () => {
    await addItem({ ...base, name: 'עגבניות', unit: 'kg' });
    await addItemsBatch('L1', 'me', [
      {
        name: 'עגבניות',
        quantity: 2,
        unit: 'unit',
        department: 'produce',
        rememberDepartment: false,
      },
    ]);
    expect(await db.items.count()).toBe(2);
  });

  it('remembers departments the user chose by hand', async () => {
    await addItemsBatch('L1', 'me', [
      { name: 'מברג', quantity: 1, unit: 'unit', department: 'cleaning', rememberDepartment: true },
    ]);
    expect((await getProductMemory('מברג'))?.department).toBe('cleaning');
  });

  it('skips empty names and invalid quantities', async () => {
    const result = await addItemsBatch('L1', 'me', [
      { name: ' ', quantity: 1, unit: 'unit', department: 'other', rememberDepartment: false },
      { name: 'חלב', quantity: 0, unit: 'unit', department: 'dairy', rememberDepartment: false },
    ]);
    expect(result.added + result.merged).toBe(0);
  });
});
