import type { ProductMemory } from '../types';

export interface StapleSplit {
  /** Starred and not on the list: what "add the staples" would add. */
  missing: ProductMemory[];
  /** Starred and already on the list. */
  present: ProductMemory[];
}

export function splitStaples(
  memories: readonly ProductMemory[],
  onList: ReadonlySet<string>,
): StapleSplit {
  const staples = memories
    .filter((memory) => memory.isStaple)
    .sort((a, b) => (a.displayName ?? a.key).localeCompare(b.displayName ?? b.key, 'he'));
  return {
    missing: staples.filter((memory) => !onList.has(memory.key)),
    present: staples.filter((memory) => onList.has(memory.key)),
  };
}
