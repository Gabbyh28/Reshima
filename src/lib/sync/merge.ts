import { db } from '../db/db';
import { enqueue, entityOf, type OutboxOp } from '../db/outbox';
import { completeDepartmentOrder } from '../db/settings';
import { DEPARTMENT_IDS, type DepartmentId } from '../departments/departments';
import { roundQuantity } from '../list/quantity';
import type { Item } from '../types';
import {
  itemFromRow,
  ItemRowSchema,
  listFromRow,
  ListRowSchema,
  memberFromRow,
  memoryFromRow,
  MemoryRowSchema,
  parseRows,
  ProfileRowSchema,
  tripFromRow,
  TripRowSchema,
} from './rows';
import { mergePurchases, samePurchases } from '../suggest/purchases';
import type { SyncTable } from './remote';

export interface MergeOptions {
  /** Live updates (not a catch-up): new items are written in on screen. */
  live?: boolean;
  /** The signed-in user: their own items never animate as "from another phone". */
  me?: string;
}

/** Pending local operations per entity id, oldest first. */
async function pendingOps(entity: 'item' | 'list' | 'memory'): Promise<Map<string, OutboxOp[]>> {
  const map = new Map<string, OutboxOp[]>();
  for (const entry of await db.outbox.orderBy('seq').toArray()) {
    const target = entityOf(entry.op);
    if (target.entity !== entity) continue;
    map.set(target.id, [...(map.get(target.id) ?? []), entry.op]);
  }
  return map;
}

/**
 * Applies server rows to IndexedDB. Local changes that have not reached the server yet are
 * replayed on top ("rebase"), so a remote update never undoes something the user just did.
 * Returns the newest `updated_at` among valid rows (the next catch-up cursor).
 */
export async function mergeRows(
  table: SyncTable,
  rows: readonly unknown[],
  options: MergeOptions = {},
): Promise<string | undefined> {
  switch (table) {
    case 'items':
      return mergeItems(rows, options);
    case 'lists':
      return mergeLists(rows);
    case 'product_memory':
      return mergeMemory(rows);
    case 'profiles':
      return mergeProfiles(rows);
    case 'shopping_trips':
      return mergeTrips(rows);
  }
}

const newest = (rows: readonly { updated_at: string }[]) =>
  rows.reduce<string | undefined>(
    (max, r) => (!max || r.updated_at > max ? r.updated_at : max),
    undefined,
  );

async function mergeItems(raw: readonly unknown[], { live = false, me }: MergeOptions) {
  const rows = parseRows(ItemRowSchema, raw);
  await db.transaction('rw', db.items, db.outbox, async () => {
    const pending = await pendingOps('item');
    for (const row of rows) {
      const ops = pending.get(row.id) ?? [];
      const local = await db.items.get(row.id);
      if (row.deleted_at) {
        // Deleted elsewhere, unless we brought it back (undo) after that.
        if (ops.some((op) => op.kind === 'restoreItem')) continue;
        if (local) await db.items.delete(row.id);
        continue;
      }
      // Our own deletion has not reached the server yet: it wins.
      if (ops.some((op) => op.kind === 'deleteItem')) continue;

      let item: Item = itemFromRow(row);
      for (const op of ops) {
        if (op.kind === 'patchItem') item = { ...item, ...op.fields };
        else if (op.kind === 'deltaItem') item.quantity = roundQuantity(item.quantity + op.delta);
      }
      if (local?.arrivedAt) item.arrivedAt = local.arrivedAt;
      else if (!local && live && item.addedBy !== me) item.arrivedAt = Date.now();
      await db.items.put(item);
    }
  });
  return newest(rows);
}

async function mergeLists(raw: readonly unknown[]) {
  const rows = parseRows(ListRowSchema, raw);
  await db.transaction('rw', db.lists, db.items, db.outbox, async () => {
    const pending = await pendingOps('list');
    for (const row of rows) {
      if (row.deleted_at) {
        await db.items.where('listId').equals(row.id).delete();
        await db.lists.delete(row.id);
        continue;
      }
      let list = listFromRow(row);
      for (const op of pending.get(row.id) ?? []) {
        if (op.kind === 'patchList') list = { ...list, ...op.fields };
      }
      await db.lists.put(list);
    }
  });
  return newest(rows);
}

/**
 * Product memory is last-writer-wins, except purchases: a phone that wrote a stale copy must not
 * erase a purchase the other phone recorded, so both sides' purchases are kept. When the server
 * is missing some, the merged memory is queued back up and the two converge.
 */
async function mergeMemory(raw: readonly unknown[]) {
  const rows = parseRows(MemoryRowSchema, raw);
  await db.transaction('rw', db.productMemory, db.outbox, async () => {
    const pending = await pendingOps('memory');
    for (const row of rows) {
      const local = await db.productMemory.get(row.key);
      const incoming = memoryFromRow(row);
      const purchases = mergePurchases(local?.purchases, incoming.purchases);
      if (pending.has(row.key)) {
        if (local) await db.productMemory.put({ ...local, purchases });
        continue;
      }
      if (samePurchases(purchases, incoming.purchases ?? [])) {
        await db.productMemory.put(incoming);
      } else {
        const healed = { ...incoming, purchases };
        await db.productMemory.put(healed);
        await enqueue({ kind: 'upsertMemory', memory: healed });
      }
    }
  });
  return newest(rows);
}

/** Archived trips never change: insert what is new. */
async function mergeTrips(raw: readonly unknown[]) {
  const rows = parseRows(TripRowSchema, raw);
  await db.trips.bulkPut(rows.map(tripFromRow));
  return newest(rows);
}

async function mergeProfiles(raw: readonly unknown[]) {
  const rows = parseRows(ProfileRowSchema, raw);
  const householdRow = await db.settings.get('householdId');
  const householdId = typeof householdRow?.value === 'string' ? householdRow.value : null;
  await db.transaction('rw', db.members, async () => {
    for (const row of rows) {
      // Someone who left the household is no longer a member.
      if (row.household_id !== householdId) await db.members.delete(row.id);
      else await db.members.put(memberFromRow(row));
    }
  });
  return newest(rows);
}

/** The shared department order from the household row (ignored while ours is pending). */
export async function mergeDepartmentOrder(value: unknown): Promise<void> {
  if (!Array.isArray(value) || value.length === 0) return;
  const order = value.filter((id): id is DepartmentId =>
    DEPARTMENT_IDS.includes(id as DepartmentId),
  );
  await db.transaction('rw', db.settings, db.outbox, async () => {
    const pending = await db.outbox
      .filter((entry) => entry.op.kind === 'setDepartmentOrder')
      .count();
    if (pending > 0) return;
    await db.settings.put({ key: 'departmentOrder', value: completeDepartmentOrder(order) });
  });
}
