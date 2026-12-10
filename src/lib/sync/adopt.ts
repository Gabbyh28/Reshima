import { db } from '../db/db';
import { ensureDefaultLists } from '../db/lists';
import { enqueue, setOutboxRecording } from '../db/outbox';
import { DEFAULT_SETTINGS, getSetting, setSetting } from '../db/settings';
import { normalizeName } from '../text/normalize';
import { listFromRow, ListRowSchema, parseRows } from './rows';
import type { Remote } from './remote';

/**
 * Called once when this device joins (or creates) a household. What the user wrote while
 * local-only is kept: lists that the household already has (same name, or both the main list)
 * are merged into the household's list, the rest are uploaded, and every item goes up with them.
 */
export async function adoptLocalData(
  remote: Remote,
  householdId: string,
  userId: string,
): Promise<void> {
  const remoteLists = parseRows(
    ListRowSchema,
    await remote.pull('lists', householdId, null),
  ).filter((row) => !row.deleted_at);

  setOutboxRecording(true);
  await db.transaction(
    'rw',
    [db.lists, db.items, db.productMemory, db.outbox, db.settings, db.members, db.trips],
    async () => {
      // Anything queued for another household (or before signing in) is replaced by this upload.
      await db.outbox.clear();
      await db.members.clear();

      const remap = new Map<string, string>();
      for (const list of await db.lists.toArray()) {
        const match =
          remoteLists.find((row) => normalizeName(row.name) === normalizeName(list.name)) ??
          (list.isDefault ? remoteLists.find((row) => row.is_default) : undefined);
        if (match) {
          remap.set(list.id, match.id);
          await db.lists.delete(list.id);
        } else {
          await enqueue({ kind: 'insertList', list });
        }
      }
      await db.lists.bulkPut(remoteLists.map(listFromRow));

      for (const item of await db.items.toArray()) {
        const adopted = {
          ...item,
          listId: remap.get(item.listId) ?? item.listId,
          // Items written before signing in were "mine".
          addedBy: isUuid(item.addedBy) ? item.addedBy : userId,
        };
        await db.items.put(adopted);
        await enqueue({ kind: 'insertItem', item: adopted });
      }
      for (const memory of await db.productMemory.toArray()) {
        await enqueue({ kind: 'upsertMemory', memory });
      }
      for (const trip of await db.trips.toArray()) {
        await enqueue({
          kind: 'insertTrip',
          trip: { ...trip, listId: remap.get(trip.listId) ?? trip.listId },
        });
      }

      const active = await getSetting('activeListId');
      if (active && remap.has(active)) await setSetting('activeListId', remap.get(active) ?? null);
      await setSetting('householdId', householdId);
      await setSetting('syncCursors', {});
    },
  );
}

/** Leaving a household (or signing out) wipes its data from this device. */
export async function resetLocalData(): Promise<void> {
  setOutboxRecording(false);
  await db.transaction(
    'rw',
    [db.lists, db.items, db.productMemory, db.outbox, db.settings, db.members, db.trips],
    async () => {
      await Promise.all([
        db.items.clear(),
        db.lists.clear(),
        db.productMemory.clear(),
        db.outbox.clear(),
        db.members.clear(),
        db.trips.clear(),
      ]);
      await setSetting('householdId', null);
      await setSetting('syncCursors', {});
      await setSetting('activeListId', null);
      await setSetting('departmentOrder', DEFAULT_SETTINGS.departmentOrder);
    },
  );
  await ensureDefaultLists();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID.test(value);
