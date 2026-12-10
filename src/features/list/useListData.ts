import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';
import { completeDepartmentOrder, DEFAULT_SETTINGS, type Settings } from '../../lib/db/settings';
import { normalizeName } from '../../lib/text/normalize';
import type { Member } from '../../lib/types';

/** All settings merged over their defaults; `undefined` while loading. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(async () => {
    const rows = await db.settings.toArray();
    const stored = Object.fromEntries(rows.map((row) => [row.key, row.value])) as Partial<Settings>;
    const settings = { ...DEFAULT_SETTINGS, ...stored };
    return { ...settings, departmentOrder: completeDepartmentOrder(settings.departmentOrder) };
  });
}

export function useLists() {
  return useLiveQuery(() => db.lists.orderBy('sortOrder').toArray());
}

export function useListItems(listId: string | undefined) {
  return useLiveQuery(
    () => (listId ? db.items.where('listId').equals(listId).toArray() : []),
    [listId],
  );
}

/** The household's members (names and inks), as last synced. */
export function useMembers(): Member[] | undefined {
  return useLiveQuery(() => db.members.toArray(), []);
}

/** Everything the household taught the app about its products. */
export function useProductMemory() {
  return useLiveQuery(() => db.productMemory.toArray(), []);
}

/**
 * Normalized names still waiting to be bought (to buy or missing), on one list or on all of them.
 * Autocomplete, staples and suggestions leave these out.
 */
export function useWaitingKeys(listId: string | 'all'): ReadonlySet<string> | undefined {
  return useLiveQuery(async () => {
    const items =
      listId === 'all'
        ? await db.items.toArray()
        : await db.items.where('listId').equals(listId).toArray();
    return new Set(
      items.filter((item) => item.status !== 'bought').map((item) => normalizeName(item.name)),
    );
  }, [listId]);
}

/** Archived trips, newest first. */
export function useTrips() {
  return useLiveQuery(() => db.trips.orderBy('finishedAt').reverse().toArray(), []);
}
