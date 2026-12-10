import type { ProductMemory } from '../types';

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Fewer purchases than this say nothing about a habit. */
export const MIN_PURCHASES = 3;
/** Suggest once this much longer than usual has passed since the last purchase. */
export const OVERDUE_FACTOR = 1.3;

export interface DueSuggestion {
  memory: ProductMemory;
  /** Usual days between purchases (median, at least 1). */
  intervalDays: number;
  /** Days since the last purchase. */
  elapsedDays: number;
  /** elapsed / usual: the most overdue comes first. */
  ratio: number;
}

/** Median gap between consecutive purchases in ms, or undefined with too few purchases. */
export function medianInterval(purchases: readonly number[] | undefined): number | undefined {
  if (!purchases || purchases.length < MIN_PURCHASES) return undefined;
  const sorted = [...purchases].sort((a, b) => a - b);
  const gaps = sorted.slice(1).map((time, i) => time - (sorted[i] ?? time));
  gaps.sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const median =
    gaps.length % 2 === 1 ? (gaps[mid] ?? 0) : ((gaps[mid - 1] ?? 0) + (gaps[mid] ?? 0)) / 2;
  return median > 0 ? median : undefined;
}

/**
 * Products that are usually bought by now and are not on any list: "you usually buy milk every
 * 5 days, it has been 7". Snoozed and silenced products are skipped.
 */
export function dueSuggestions(
  memories: readonly ProductMemory[],
  onList: ReadonlySet<string>,
  now: number,
): DueSuggestion[] {
  const due: DueSuggestion[] = [];
  for (const memory of memories) {
    if (memory.neverSuggest || onList.has(memory.key)) continue;
    if (memory.snoozedUntil !== undefined && memory.snoozedUntil > now) continue;
    const interval = medianInterval(memory.purchases);
    const last = memory.purchases?.[memory.purchases.length - 1];
    if (interval === undefined || last === undefined) continue;
    const elapsed = now - last;
    if (elapsed < interval * OVERDUE_FACTOR) continue;
    due.push({
      memory,
      intervalDays: Math.max(1, Math.round(interval / DAY_MS)),
      elapsedDays: Math.max(1, Math.round(elapsed / DAY_MS)),
      ratio: elapsed / interval,
    });
  }
  return due.sort((a, b) => b.ratio - a.ratio);
}

/** "Not now": quiet for half the usual gap, and at least a day. */
export function snoozeUntil(suggestion: DueSuggestion, now: number): number {
  return now + Math.max(DAY_MS, (suggestion.intervalDays * DAY_MS) / 2);
}
