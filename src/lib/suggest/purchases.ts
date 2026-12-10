/** How many recent purchases of a product are kept (enough for a stable median). */
export const MAX_PURCHASES = 12;

/** Crossing out twice within this window is one purchase (several taps, two phones, one trip). */
export const SAME_TRIP_MS = 12 * 60 * 60 * 1000;

/** Un-crossing an item this soon after crossing it out undoes the purchase: it was a slip. */
export const UNDO_MS = 2 * 60 * 60 * 1000;

/** Sorted, with purchases of the same trip folded into one (the later), newest MAX_PURCHASES. */
export function normalizePurchases(times: readonly number[]): number[] {
  const sorted = [...times].filter(Number.isFinite).sort((a, b) => a - b);
  const out: number[] = [];
  for (const time of sorted) {
    const last = out[out.length - 1];
    if (last !== undefined && time - last < SAME_TRIP_MS) out[out.length - 1] = time;
    else out.push(time);
  }
  return out.slice(-MAX_PURCHASES);
}

export function recordPurchase(purchases: readonly number[] | undefined, now: number): number[] {
  return normalizePurchases([...(purchases ?? []), now]);
}

/** Removes the latest purchase if it was made in the last UNDO_MS. */
export function undoPurchase(purchases: readonly number[] | undefined, now: number): number[] {
  const list = [...(purchases ?? [])];
  const last = list[list.length - 1];
  if (last !== undefined && now - last < UNDO_MS) list.pop();
  return list;
}

/** Purchases seen by two phones: both count. */
export function mergePurchases(
  a: readonly number[] | undefined,
  b: readonly number[] | undefined,
): number[] {
  return normalizePurchases([...(a ?? []), ...(b ?? [])]);
}

export const samePurchases = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((time, i) => time === b[i]);
