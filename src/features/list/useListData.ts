import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../lib/db/db';
import { completeDepartmentOrder, DEFAULT_SETTINGS, type Settings } from '../../lib/db/settings';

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
