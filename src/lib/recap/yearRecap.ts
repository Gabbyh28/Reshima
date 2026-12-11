import type { DepartmentId } from '../departments/departments';
import { normalizeName } from '../text/normalize';
import type { ShoppingTrip } from '../types';

export interface RecapProduct {
  name: string;
  /** In how many trips it was bought. */
  trips: number;
}

export interface RecapPerson {
  id: string;
  count: number;
}

export interface YearRecap {
  year: number;
  trips: number;
  /** Product lines crossed out as bought. */
  itemsBought: number;
  /** Different products bought. */
  distinctProducts: number;
  /** Most often bought, by the number of trips (at most 5). */
  topProducts: RecapProduct[];
  topDepartment: { department: DepartmentId; items: number } | undefined;
  /** 0 = January. */
  busiestMonth: { month: number; trips: number } | undefined;
  /** 0 = Sunday. */
  favoriteWeekday: { weekday: number; trips: number } | undefined;
  /** Who finished the most trips. */
  topShopper: RecapPerson | undefined;
  /** Who wrote the most of what was bought. */
  topWriter: RecapPerson | undefined;
  /** The product most often missing at the store (at least twice). */
  elusive: RecapProduct | undefined;
  /** Kilograms of fruit and vegetables bought (by weight only). */
  produceKg: number;
}

/** The years that have finished trips, newest first. */
export function recapYears(trips: readonly ShoppingTrip[]): number[] {
  return [...new Set(trips.map((trip) => new Date(trip.finishedAt).getFullYear()))].sort(
    (a, b) => b - a,
  );
}

/** Largest by count; ties go to the one seen first, so the result is stable. */
function top<K>(counts: Map<K, number>): [K, number] | undefined {
  let best: [K, number] | undefined;
  for (const entry of counts) if (!best || entry[1] > best[1]) best = entry;
  return best;
}

function bump<K>(counts: Map<K, number>, key: K, by = 1) {
  counts.set(key, (counts.get(key) ?? 0) + by);
}

/** A year of shopping, from the archive: the numbers behind "סיכום השנה". */
export function yearRecap(trips: readonly ShoppingTrip[], year: number): YearRecap {
  const inYear = trips
    .filter((trip) => new Date(trip.finishedAt).getFullYear() === year)
    .sort((a, b) => a.finishedAt - b.finishedAt);

  const productTrips = new Map<string, number>();
  const missingTrips = new Map<string, number>();
  /** The name as last written, per normalized key. */
  const names = new Map<string, string>();
  const departments = new Map<DepartmentId, number>();
  const months = new Map<number, number>();
  const weekdays = new Map<number, number>();
  const shoppers = new Map<string, number>();
  const writers = new Map<string, number>();
  let itemsBought = 0;
  let produceKg = 0;

  for (const trip of inYear) {
    const date = new Date(trip.finishedAt);
    bump(months, date.getMonth());
    bump(weekdays, date.getDay());
    bump(shoppers, trip.finishedBy);

    const seen = new Set<string>();
    for (const item of trip.bought) {
      itemsBought += 1;
      const key = normalizeName(item.name);
      names.set(key, item.name);
      if (!seen.has(key)) bump(productTrips, key);
      seen.add(key);
      bump(departments, item.department);
      bump(writers, item.addedBy);
      if (item.department === 'produce') {
        if (item.unit === 'kg') produceKg += item.quantity;
        if (item.unit === 'gram') produceKg += item.quantity / 1000;
      }
    }
    const missed = new Set<string>();
    for (const item of trip.missing) {
      const key = normalizeName(item.name);
      if (!names.has(key)) names.set(key, item.name);
      if (!missed.has(key)) bump(missingTrips, key);
      missed.add(key);
    }
  }

  const product = ([key, count]: [string, number]): RecapProduct => ({
    name: names.get(key) ?? key,
    trips: count,
  });
  const person = (entry: [string, number] | undefined) =>
    entry ? { id: entry[0], count: entry[1] } : undefined;
  const department = top(departments);
  const month = top(months);
  const weekday = top(weekdays);
  const elusive = top(missingTrips);

  return {
    year,
    trips: inYear.length,
    itemsBought,
    distinctProducts: productTrips.size,
    topProducts: [...productTrips]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(product),
    topDepartment: department && { department: department[0], items: department[1] },
    busiestMonth: month && { month: month[0], trips: month[1] },
    favoriteWeekday: weekday && { weekday: weekday[0], trips: weekday[1] },
    topShopper: person(top(shoppers)),
    topWriter: person(top(writers)),
    elusive: elusive && elusive[1] >= 2 ? product(elusive) : undefined,
    produceKg: Math.round(produceKg * 10) / 10,
  };
}
