import type { DepartmentId } from '../departments/departments';
import type { Item, ProductMemory, ShoppingList, ShoppingTrip } from '../types';
import { db } from './db';

/**
 * Local changes waiting to reach the server, in local field names. The sync layer maps them to
 * server rows with the household id at push time, so queued work survives a household switch
 * only through `adoptLocalData` (see lib/sync).
 */
export type OutboxOp =
  | { kind: 'insertItem'; item: Item }
  /** Re-creates a deleted item (undo); unlike insert it overwrites what the server has. */
  | { kind: 'restoreItem'; item: Item }
  | { kind: 'patchItem'; id: string; fields: ItemPatch }
  /** Relative quantity change: concurrent additions from two phones both count. */
  | { kind: 'deltaItem'; id: string; delta: number }
  | { kind: 'deleteItem'; id: string }
  | { kind: 'insertList'; list: ShoppingList }
  | { kind: 'patchList'; id: string; fields: Partial<Pick<ShoppingList, 'name' | 'sortOrder'>> }
  | { kind: 'upsertMemory'; memory: ProductMemory }
  | { kind: 'setDepartmentOrder'; order: DepartmentId[] }
  /** Archived trips never change once written. */
  | { kind: 'insertTrip'; trip: ShoppingTrip };

export type ItemPatch = Partial<
  Pick<Item, 'name' | 'quantity' | 'unit' | 'department' | 'status' | 'listId'>
>;

export interface OutboxEntry {
  /** Auto-increment: the push order. */
  seq?: number;
  /** Unique per operation; the server uses it to apply deltas exactly once. */
  opId: string;
  op: OutboxOp;
  createdAt: number;
  attempts: number;
}

let recording = false;
const listeners = new Set<() => void>();

/**
 * Turned on once the device belongs to a household. Before that the app is local-only and its
 * data is uploaded in one go when a household is created or joined.
 */
export function setOutboxRecording(on: boolean): void {
  recording = on;
}

export function isOutboxRecording(): boolean {
  return recording;
}

/** Called (after the current transaction) whenever something was queued. */
export function onOutboxChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Queues an operation. Call it inside the same transaction as the local write (with db.outbox). */
export async function enqueue(op: OutboxOp): Promise<void> {
  if (!recording) return;
  await db.outbox.add({ opId: crypto.randomUUID(), op, createdAt: Date.now(), attempts: 0 });
  // After commit: setTimeout runs once the transaction's microtasks are done.
  setTimeout(() => listeners.forEach((listener) => listener()), 0);
}

/** The entity an operation is about, for rebasing remote rows over pending local changes. */
export function entityOf(op: OutboxOp): {
  entity: 'item' | 'list' | 'memory' | 'household' | 'trip';
  id: string;
} {
  switch (op.kind) {
    case 'insertItem':
    case 'restoreItem':
      return { entity: 'item', id: op.item.id };
    case 'patchItem':
    case 'deltaItem':
    case 'deleteItem':
      return { entity: 'item', id: op.id };
    case 'insertList':
      return { entity: 'list', id: op.list.id };
    case 'patchList':
      return { entity: 'list', id: op.id };
    case 'upsertMemory':
      return { entity: 'memory', id: op.memory.key };
    case 'setDepartmentOrder':
      return { entity: 'household', id: 'household' };
    case 'insertTrip':
      return { entity: 'trip', id: op.trip.id };
  }
}
