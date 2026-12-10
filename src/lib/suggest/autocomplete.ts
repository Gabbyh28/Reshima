import { normalizeName } from '../text/normalize';
import type { ProductMemory } from '../types';

const DAY = 24 * 60 * 60 * 1000;
/** Every 30 days without being added halves a product's weight. */
const HALF_LIFE_DAYS = 30;

/** How often and how lately the household writes this product. */
export function frecency(memory: ProductMemory, now: number): number {
  const ageDays = Math.max(0, now - memory.lastAddedAt) / DAY;
  const uses = memory.timesAdded + (memory.purchases?.length ?? 0) * 0.5;
  return uses * 0.5 ** (ageDays / HALF_LIFE_DAYS);
}

/**
 * Products the household has written before that match what is being typed: names that start
 * with it first, then names with a later word that starts with it ("גבינה צהובה" for "צה"),
 * ranked by frecency. Products already waiting on the list are left out.
 */
export function completions(
  typed: string,
  memories: readonly ProductMemory[],
  onList: ReadonlySet<string>,
  now: number,
  limit = 4,
): ProductMemory[] {
  const query = normalizeName(typed);
  if (!query) return [];
  const scored: { memory: ProductMemory; tier: number; score: number }[] = [];
  for (const memory of memories) {
    if (memory.key === query || onList.has(memory.key)) continue;
    const tier = memory.key.startsWith(query)
      ? 0
      : memory.key.split(' ').some((word) => word.startsWith(query))
        ? 1
        : -1;
    if (tier < 0) continue;
    scored.push({ memory, tier, score: frecency(memory, now) });
  }
  return scored
    .sort(
      (a, b) =>
        a.tier - b.tier || b.score - a.score || a.memory.key.localeCompare(b.memory.key, 'he'),
    )
    .slice(0, limit)
    .map(({ memory }) => memory);
}
