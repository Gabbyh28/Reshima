import { classifyProduct } from '../departments/classify';
import type { DepartmentId } from '../departments/departments';
import { isValidQuantity, roundQuantity, stepQuantity } from '../list/quantity';
import { recordPurchase, undoPurchase } from '../suggest/purchases';
import { cleanName, normalizeName } from '../text/normalize';
import type { Item, ItemStatus, ProductMemory, UnitId } from '../types';
import { db } from './db';
import { enqueue, type ItemPatch } from './outbox';

export interface NewItemInput {
  listId: string;
  name: string;
  quantity: number;
  unit: UnitId;
  addedBy: string;
  /** When omitted, it is taken from the household's memory, then the dictionary. */
  department?: DepartmentId | undefined;
}

export class InvalidItemError extends Error {}

/** Department for a name: what the household taught us first, then the dictionary. */
export async function resolveDepartment(name: string): Promise<DepartmentId> {
  const memory = await db.productMemory.get(normalizeName(name));
  return memory?.department ?? classifyProduct(name) ?? 'other';
}

/** An item with the same name that is still to be bought (or missing), if any. */
export async function findDuplicate(listId: string, name: string): Promise<Item | undefined> {
  const key = normalizeName(name);
  const items = await db.items.where('listId').equals(listId).toArray();
  return items.find((item) => item.status !== 'bought' && normalizeName(item.name) === key);
}

export async function addItem(input: NewItemInput): Promise<Item> {
  const name = cleanName(input.name);
  if (!name) throw new InvalidItemError('empty name');
  if (!isValidQuantity(input.quantity)) throw new InvalidItemError('invalid quantity');

  return db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const now = Date.now();
    const item: Item = {
      id: crypto.randomUUID(),
      listId: input.listId,
      name,
      quantity: roundQuantity(input.quantity),
      unit: input.unit,
      department: input.department ?? (await resolveDepartment(name)),
      status: 'toBuy',
      addedBy: input.addedBy,
      createdAt: now,
      updatedAt: now,
    };
    await db.items.add(item);
    await enqueue({ kind: 'insertItem', item });
    await touchMemory(name, { unit: item.unit }, now);
    return item;
  });
}

/** Writes a local patch and queues the same fields for the server. */
async function update(id: string, patch: ItemPatch): Promise<void> {
  await db.transaction('rw', db.items, db.outbox, async () => {
    const changed = await db.items.update(id, { ...patch, updatedAt: Date.now() });
    if (changed) await enqueue({ kind: 'patchItem', id, fields: patch });
  });
}

/** Changes the quantity by a relative amount, queued as a delta (see `increment_qty`). */
async function addToQuantity(item: Item, next: number): Promise<void> {
  const quantity = roundQuantity(next);
  const delta = roundQuantity(quantity - item.quantity);
  if (delta === 0) return;
  await db.items.update(item.id, { quantity, updatedAt: Date.now() });
  await enqueue({ kind: 'deltaItem', id: item.id, delta });
}

export async function changeQuantity(id: string, direction: 1 | -1): Promise<void> {
  await db.transaction('rw', db.items, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return;
    await addToQuantity(item, stepQuantity(item.quantity, item.unit, direction));
  });
}

export async function setQuantity(id: string, quantity: number, unit: UnitId): Promise<void> {
  if (!isValidQuantity(quantity)) throw new InvalidItemError('invalid quantity');
  await update(id, { quantity: roundQuantity(quantity), unit });
}

/** Adds to an existing item's quantity (used when merging a duplicate). */
export async function increaseQuantity(id: string, amount: number): Promise<void> {
  await db.transaction('rw', db.items, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return;
    await addToQuantity(item, item.quantity + amount);
    if (item.status !== 'toBuy') await update(id, { status: 'toBuy' });
  });
}

export async function setStatus(id: string, status: ItemStatus): Promise<void> {
  await db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return;
    await update(id, { status });
    await notePurchase(item, status);
  });
}

/**
 * Crossing an item out is a purchase, remembered for smart suggestions. Un-crossing it soon
 * after takes the purchase back (a slip of the finger).
 */
async function notePurchase(item: Item, next: ItemStatus): Promise<void> {
  const now = Date.now();
  if (next === 'bought' && item.status !== 'bought') {
    await updateMemory(item.name, (m) => ({ purchases: recordPurchase(m?.purchases, now) }), now);
  } else if (item.status === 'bought' && next !== 'bought') {
    await updateMemory(item.name, (m) => ({ purchases: undoPurchase(m?.purchases, now) }), now);
  }
}

/** Tap: to-buy ⇄ bought. A missing item that gets tapped counts as bought after all. */
export async function toggleBought(id: string): Promise<ItemStatus | undefined> {
  return db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return undefined;
    const status: ItemStatus = item.status === 'bought' ? 'toBuy' : 'bought';
    await update(id, { status });
    await notePurchase(item, status);
    return status;
  });
}

/** Swipe or long press: to-buy ⇄ missing. */
export async function toggleMissing(id: string): Promise<ItemStatus | undefined> {
  return db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return undefined;
    const status: ItemStatus = item.status === 'missing' ? 'toBuy' : 'missing';
    await update(id, { status });
    await notePurchase(item, status);
    return status;
  });
}

export async function renameItem(id: string, name: string): Promise<void> {
  const clean = cleanName(name);
  if (!clean) throw new InvalidItemError('empty name');
  await update(id, { name: clean });
}

/** Moves an item to another department and remembers the choice for next time. */
export async function setDepartment(id: string, department: DepartmentId): Promise<void> {
  await db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return;
    await update(id, { department });
    await touchMemory(item.name, { department }, Date.now(), false);
  });
}

/** Deletes an item and returns it, so the caller can offer "undo". */
export async function deleteItem(id: string): Promise<Item | undefined> {
  return db.transaction('rw', db.items, db.outbox, async () => {
    const item = await db.items.get(id);
    if (item) {
      await db.items.delete(id);
      await enqueue({ kind: 'deleteItem', id });
    }
    return item;
  });
}

export async function restoreItem(item: Item): Promise<void> {
  await db.transaction('rw', db.items, db.outbox, async () => {
    const restored = { ...item, updatedAt: Date.now() };
    await db.items.put(restored);
    await enqueue({ kind: 'restoreItem', item: restored });
  });
}

/**
 * Writes the household's memory of a product and queues it for the server. Call inside a
 * transaction that includes db.productMemory and db.outbox.
 */
export async function updateMemory(
  name: string,
  patch: (existing: ProductMemory | undefined) => Partial<Omit<ProductMemory, 'key'>>,
  now = Date.now(),
): Promise<ProductMemory | undefined> {
  const key = normalizeName(name);
  if (!key) return undefined;
  const existing = await db.productMemory.get(key);
  const memory: ProductMemory = {
    timesAdded: 0,
    lastAddedAt: now,
    ...existing,
    key,
    displayName: existing?.displayName ?? cleanName(name),
    ...patch(existing),
  };
  await db.productMemory.put(memory);
  await enqueue({ kind: 'upsertMemory', memory });
  return memory;
}

async function touchMemory(
  name: string,
  patch: Partial<Pick<ProductMemory, 'department' | 'unit'>>,
  now: number,
  countAsAdded = true,
): Promise<void> {
  await updateMemory(
    name,
    (existing) => ({
      ...patch,
      ...(countAsAdded ? { displayName: cleanName(name) } : {}),
      timesAdded: (existing?.timesAdded ?? 0) + (countAsAdded ? 1 : 0),
      lastAddedAt: countAsAdded ? now : (existing?.lastAddedAt ?? now),
    }),
    now,
  );
}

export interface ItemDetails {
  name: string;
  quantity: number;
  unit: UnitId;
  department: DepartmentId;
  status: ItemStatus;
}

/** Saves the edit sheet in one transaction. A changed department is remembered for next time. */
export async function updateItemDetails(id: string, details: ItemDetails): Promise<void> {
  const name = cleanName(details.name);
  if (!name) throw new InvalidItemError('empty name');
  if (!isValidQuantity(details.quantity)) throw new InvalidItemError('invalid quantity');

  await db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item) return;
    await update(id, { ...details, name, quantity: roundQuantity(details.quantity) });
    await notePurchase(item, details.status);
    if (details.department !== item.department) {
      await touchMemory(name, { department: details.department }, Date.now(), false);
    }
  });
}

export async function getProductMemory(name: string): Promise<ProductMemory | undefined> {
  return db.productMemory.get(normalizeName(name));
}

export interface BatchDraft {
  name: string;
  quantity: number;
  unit: UnitId;
  department: DepartmentId;
  /** The user picked this department by hand: remember it for next time. */
  rememberDepartment: boolean;
}

export interface BatchResult {
  added: number;
  merged: number;
  departments: DepartmentId[];
}

/**
 * Adds several items in one transaction (the confirm sheet's "add all"). An item that is
 * already on the list in the same unit gets its quantity increased instead of a second line.
 */
export async function addItemsBatch(
  listId: string,
  addedBy: string,
  drafts: readonly BatchDraft[],
): Promise<BatchResult> {
  const valid = drafts.filter((d) => cleanName(d.name) && isValidQuantity(d.quantity));
  return db.transaction('rw', db.items, db.productMemory, db.outbox, async () => {
    const result: BatchResult = { added: 0, merged: 0, departments: [] };
    for (const draft of valid) {
      const existing = await findDuplicate(listId, draft.name);
      if (existing && existing.unit === draft.unit) {
        await increaseQuantity(existing.id, draft.quantity);
        result.merged += 1;
        result.departments.push(existing.department);
        continue;
      }
      const item = await addItem({ listId, addedBy, ...draft });
      if (draft.rememberDepartment) {
        await touchMemory(item.name, { department: draft.department }, Date.now(), false);
      }
      result.added += 1;
      result.departments.push(item.department);
    }
    return result;
  });
}
