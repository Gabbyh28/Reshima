import type { Item, ShoppingTrip, TripItem } from '../types';
import { db } from './db';
import { addItemsBatch, getProductMemory, type BatchResult } from './items';
import { enqueue } from './outbox';

const toTripItem = (item: Item): TripItem => ({
  name: item.name,
  quantity: item.quantity,
  unit: item.unit,
  department: item.department,
  addedBy: item.addedBy,
});

/**
 * Ends a shopping trip on a list: what was bought and what was missing go to the archive as an
 * old note, bought items leave the list, and missing ones go back to "to buy" for next time.
 * Returns the archived trip, or undefined when nothing was bought or missing.
 */
export async function finishShopping(
  listId: string,
  finishedBy: string,
): Promise<ShoppingTrip | undefined> {
  return db.transaction('rw', [db.items, db.lists, db.trips, db.outbox], async () => {
    const list = await db.lists.get(listId);
    const items = await db.items.where('listId').equals(listId).toArray();
    const bought = items.filter((item) => item.status === 'bought');
    const missing = items.filter((item) => item.status === 'missing');
    if (!list || bought.length + missing.length === 0) return undefined;

    const now = Date.now();
    const trip: ShoppingTrip = {
      id: crypto.randomUUID(),
      listId,
      listName: list.name,
      finishedAt: now,
      finishedBy,
      bought: bought.map(toTripItem),
      missing: missing.map(toTripItem),
    };
    await db.trips.add(trip);
    await enqueue({ kind: 'insertTrip', trip });

    for (const item of bought) {
      await db.items.delete(item.id);
      await enqueue({ kind: 'deleteItem', id: item.id });
    }
    for (const item of missing) {
      await db.items.update(item.id, { status: 'toBuy', updatedAt: now });
      await enqueue({ kind: 'patchItem', id: item.id, fields: { status: 'toBuy' } });
    }
    return trip;
  });
}

/** Copies products from an old note onto a list (merging with what is already there). */
export async function copyTripItems(
  listId: string,
  addedBy: string,
  items: readonly TripItem[],
): Promise<BatchResult> {
  const drafts = await Promise.all(
    items.map(async (item) => ({
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      // A department corrected since that trip wins over the one in the old note.
      department: (await getProductMemory(item.name))?.department ?? item.department,
      rememberDepartment: false,
    })),
  );
  return addItemsBatch(listId, addedBy, drafts);
}
