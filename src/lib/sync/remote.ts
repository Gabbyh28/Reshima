import type { OutboxEntry } from '../db/outbox';

export type SyncTable = 'lists' | 'items' | 'product_memory' | 'profiles' | 'shopping_trips';

/** Pull order: lists before the items that point at them. */
export const SYNC_TABLES: readonly SyncTable[] = [
  'profiles',
  'lists',
  'items',
  'product_memory',
  'shopping_trips',
];

/** A failed server call. `permanent` errors (bad data, no permission) will never succeed. */
export class RemoteError extends Error {
  constructor(
    message: string,
    readonly permanent: boolean,
  ) {
    super(message);
    this.name = 'RemoteError';
  }
}

/**
 * Everything the sync engine needs from the server. The Supabase implementation lives in
 * lib/supabase; tests use an in-memory one.
 */
export interface Remote {
  /** Applies one queued operation. Must be idempotent: it may be retried after a lost reply. */
  apply: (entry: OutboxEntry, householdId: string) => Promise<void>;
  /** Rows of a table changed at or after `since` (all rows when `null`), including soft-deleted ones. */
  pull: (table: SyncTable, householdId: string, since: string | null) => Promise<unknown[]>;
  /** The household's shared department order, if any. */
  pullDepartmentOrder: (householdId: string) => Promise<unknown>;
}

export interface RealtimeHandlers {
  onRow: (table: SyncTable, row: unknown) => void;
  /** Connected (again): anything missed while away must be caught up. */
  onConnected: () => void;
}

/** Live changes from other phones. Returns an unsubscribe function. */
export type RealtimeSource = (householdId: string, handlers: RealtimeHandlers) => () => void;
