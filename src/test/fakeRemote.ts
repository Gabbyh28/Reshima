import type { OutboxEntry } from '../lib/db/outbox';
import { RemoteError, type Remote, type SyncTable } from '../lib/sync/remote';
import { itemToRow, listToRow, memoryToRow, tripToRow } from '../lib/sync/rows';

type Row = Record<string, unknown> & { updated_at: string };

/**
 * An in-memory stand-in for the Supabase backend with the same semantics as the real one:
 * server-owned `updated_at`, soft deletes, insert-or-ignore, exactly-once deltas.
 */
export class FakeServer implements Remote {
  tables: Record<SyncTable, Map<string, Row>> = {
    items: new Map(),
    lists: new Map(),
    product_memory: new Map(),
    profiles: new Map(),
    shopping_trips: new Map(),
  };
  departmentOrder: string[] = [];
  online = true;
  /** Fail the next N calls with a permanent error (e.g. a constraint). */
  rejectNext = 0;
  applied: OutboxEntry[] = [];
  private appliedOps = new Set<string>();
  private clock = Date.parse('2030-01-01T00:00:00Z');

  now(): string {
    this.clock += 1;
    return new Date(this.clock).toISOString();
  }

  private gate() {
    if (!this.online) throw new RemoteError('Failed to fetch', false);
    if (this.rejectNext > 0) {
      this.rejectNext -= 1;
      throw new RemoteError('23514: check violation', true);
    }
  }

  write(
    table: SyncTable,
    key: string,
    fields: Record<string, unknown>,
    upsert = true,
  ): Row | undefined {
    const existing = this.tables[table].get(key);
    if (!existing && !upsert) return undefined;
    const row: Row = { ...existing, ...fields, updated_at: this.now() };
    this.tables[table].set(key, row);
    return row;
  }

  apply = async (entry: OutboxEntry, householdId: string) => {
    this.gate();
    const { op } = entry;
    switch (op.kind) {
      case 'insertItem':
        if (!this.tables.items.has(op.item.id)) {
          this.write('items', op.item.id, {
            ...itemToRow(op.item, householdId),
            added_by: op.item.addedBy,
          });
        }
        break;
      case 'restoreItem':
        this.write('items', op.item.id, {
          ...itemToRow(op.item, householdId),
          added_by: op.item.addedBy,
        });
        break;
      case 'patchItem': {
        const { listId, ...rest } = op.fields;
        this.write('items', op.id, listId ? { ...rest, list_id: listId } : rest, false);
        break;
      }
      case 'deltaItem': {
        if (this.appliedOps.has(entry.opId)) break;
        this.appliedOps.add(entry.opId);
        const row = this.tables.items.get(op.id);
        if (row) this.write('items', op.id, { quantity: Number(row.quantity) + op.delta });
        break;
      }
      case 'deleteItem':
        this.write('items', op.id, { deleted_at: this.now() }, false);
        break;
      case 'insertList':
        if (!this.tables.lists.has(op.list.id))
          this.write('lists', op.list.id, listToRow(op.list, householdId));
        break;
      case 'patchList':
        this.write('lists', op.id, op.fields, false);
        break;
      case 'upsertMemory':
        this.write('product_memory', op.memory.key, memoryToRow(op.memory, householdId));
        break;
      case 'setDepartmentOrder':
        this.departmentOrder = op.order;
        break;
      case 'insertTrip':
        if (!this.tables.shopping_trips.has(op.trip.id)) {
          this.write('shopping_trips', op.trip.id, {
            ...tripToRow(op.trip, householdId),
            finished_by: op.trip.finishedBy,
          });
        }
        break;
    }
    this.applied.push(entry);
  };

  pull = async (table: SyncTable, householdId: string, since: string | null) => {
    this.gate();
    return [...this.tables[table].values()].filter(
      (row) =>
        (table === 'profiles' || row.household_id === householdId) &&
        (!since || row.updated_at >= since),
    );
  };

  pullDepartmentOrder = async () => {
    this.gate();
    return this.departmentOrder;
  };
}
