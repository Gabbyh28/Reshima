import { cleanName } from '../text/normalize';
import type { ShoppingList } from '../types';
import { db } from './db';
import { enqueue } from './outbox';

export const DEFAULT_LIST_NAMES = ['רשימה ראשית', 'סופר', 'פארם', 'שוק'] as const;

/** Creates the starter lists on first run; returns the default list. */
export async function ensureDefaultLists(): Promise<ShoppingList> {
  return db.transaction('rw', db.lists, db.outbox, async () => {
    const existing = await db.lists.orderBy('sortOrder').toArray();
    const current = existing.find((l) => l.isDefault) ?? existing[0];
    if (current) return current;

    const now = Date.now();
    const lists: ShoppingList[] = DEFAULT_LIST_NAMES.map((name, index) => ({
      id: crypto.randomUUID(),
      name,
      isDefault: index === 0,
      sortOrder: index,
      createdAt: now,
    }));
    await db.lists.bulkAdd(lists);
    for (const list of lists) await enqueue({ kind: 'insertList', list });
    return lists[0] as ShoppingList;
  });
}

export async function addList(name: string): Promise<ShoppingList> {
  return db.transaction('rw', db.lists, db.outbox, async () => {
    const last = await db.lists.orderBy('sortOrder').last();
    const list: ShoppingList = {
      id: crypto.randomUUID(),
      name: cleanName(name),
      isDefault: false,
      sortOrder: (last?.sortOrder ?? -1) + 1,
      createdAt: Date.now(),
    };
    await db.lists.add(list);
    await enqueue({ kind: 'insertList', list });
    return list;
  });
}
