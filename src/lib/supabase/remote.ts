import type { PostgrestError } from '@supabase/supabase-js';
import type { ItemPatch, OutboxEntry } from '../db/outbox';
import { RemoteError, type Remote, type SyncTable } from '../sync/remote';
import { itemToRow, listToRow, memoryToRow, tripToRow } from '../sync/rows';
import type { Supabase } from './client';

const PAGE = 1000;

/**
 * Data errors (invalid value, constraint, permission) never succeed on retry; anything else
 * (network, timeouts, expired token being refreshed, 5xx) is worth trying again.
 */
export function toRemoteError(error: Pick<PostgrestError, 'code' | 'message'>): RemoteError {
  const permanent = /^(22|23|42)[0-9A-Z]{3}$/.test(error.code) || error.code === 'P0002';
  return new RemoteError(`${error.code}: ${error.message}`, permanent);
}

function check(result: { error: PostgrestError | null }): void {
  if (result.error) throw toRemoteError(result.error);
}

function patchToRow(fields: ItemPatch) {
  const { listId, ...rest } = fields;
  return listId === undefined ? rest : { ...rest, list_id: listId };
}

export function createSupabaseRemote(supabase: Supabase): Remote {
  return {
    async apply(entry: OutboxEntry, householdId: string) {
      const { op } = entry;
      try {
        switch (op.kind) {
          case 'insertItem':
            return check(
              await supabase.from('items').upsert(itemToRow(op.item, householdId), {
                onConflict: 'id',
                ignoreDuplicates: true,
              }),
            );
          case 'restoreItem':
            return check(await supabase.from('items').upsert(itemToRow(op.item, householdId)));
          case 'patchItem':
            return check(
              await supabase.from('items').update(patchToRow(op.fields)).eq('id', op.id),
            );
          case 'deltaItem':
            return check(
              await supabase.rpc('increment_qty', {
                op_id: entry.opId,
                item_id: op.id,
                delta: op.delta,
              }),
            );
          case 'deleteItem':
            return check(
              await supabase
                .from('items')
                .update({ deleted_at: new Date().toISOString() })
                .eq('id', op.id),
            );
          case 'insertList':
            return check(
              await supabase.from('lists').upsert(listToRow(op.list, householdId), {
                onConflict: 'id',
                ignoreDuplicates: true,
              }),
            );
          case 'patchList': {
            const { sortOrder, ...rest } = op.fields;
            const row = sortOrder === undefined ? rest : { ...rest, sort_order: sortOrder };
            return check(await supabase.from('lists').update(row).eq('id', op.id));
          }
          case 'upsertMemory':
            return check(
              await supabase
                .from('product_memory')
                .upsert(memoryToRow(op.memory, householdId), { onConflict: 'household_id,key' }),
            );
          case 'insertTrip':
            return check(
              await supabase.from('shopping_trips').upsert(tripToRow(op.trip, householdId), {
                onConflict: 'id',
                ignoreDuplicates: true,
              }),
            );
          case 'setDepartmentOrder':
            return check(
              await supabase
                .from('households')
                .update({ department_order: op.order })
                .eq('id', householdId),
            );
        }
      } catch (error) {
        if (error instanceof RemoteError) throw error;
        // fetch itself failed: offline.
        throw new RemoteError(error instanceof Error ? error.message : 'network', false);
      }
    },

    async pull(table: SyncTable, householdId: string, since: string | null) {
      const rows: unknown[] = [];
      for (let from = 0; ; from += PAGE) {
        let query = supabase
          .from(table)
          .select('*')
          .eq('household_id', householdId)
          .order('updated_at')
          .range(from, from + PAGE - 1);
        if (since) query = query.gte('updated_at', since);
        const { data, error } = await query;
        if (error) throw toRemoteError(error);
        rows.push(...data);
        if (data.length < PAGE) return rows;
      }
    },

    async pullDepartmentOrder(householdId: string) {
      const { data, error } = await supabase
        .from('households')
        .select('department_order')
        .eq('id', householdId)
        .maybeSingle();
      if (error) throw toRemoteError(error);
      return data?.department_order;
    },
  };
}
