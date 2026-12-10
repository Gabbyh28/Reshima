import { isValidQuantity, roundQuantity } from '../list/quantity';
import type { ProductMemory, UnitId } from '../types';
import { db } from './db';
import { addItemsBatch, resolveDepartment, updateMemory, type BatchResult } from './items';

const write = <T>(work: () => Promise<T>) =>
  db.transaction('rw', db.productMemory, db.outbox, work);

/** Stars (or un-stars) a product as a staple, with the amount to put back on the list. */
export async function setStaple(
  name: string,
  isStaple: boolean,
  amount?: { quantity: number; unit: UnitId },
): Promise<void> {
  await write(() =>
    updateMemory(name, () =>
      isStaple
        ? {
            isStaple: true,
            ...(amount && isValidQuantity(amount.quantity)
              ? { stapleQuantity: roundQuantity(amount.quantity), unit: amount.unit }
              : {}),
          }
        : { isStaple: false },
    ),
  );
}

/** "Not now": quiet until `until`. */
export async function snoozeSuggestion(key: string, until: number): Promise<void> {
  await write(() => updateKey(key, { snoozedUntil: until }));
}

/** "Don't suggest": never again (until the product is starred or the user asks). */
export async function stopSuggesting(key: string): Promise<void> {
  await write(() => updateKey(key, { neverSuggest: true }));
}

async function updateKey(key: string, patch: Partial<ProductMemory>) {
  const existing = await db.productMemory.get(key);
  if (existing) await updateMemory(existing.displayName ?? key, () => patch);
}

/** Puts the chosen staples on a list; ones already there get their amount added. */
export async function addStaples(
  listId: string,
  addedBy: string,
  memories: readonly ProductMemory[],
): Promise<BatchResult> {
  const drafts = await Promise.all(
    memories.map(async (memory) => {
      const name = memory.displayName ?? memory.key;
      return {
        name,
        quantity: memory.stapleQuantity ?? 1,
        unit: memory.unit ?? 'unit',
        department: memory.department ?? (await resolveDepartment(name)),
        rememberDepartment: false,
      };
    }),
  );
  return addItemsBatch(listId, addedBy, drafts);
}
