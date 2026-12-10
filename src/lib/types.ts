import type { DepartmentId } from './departments/departments';

export type UnitId = 'unit' | 'kg' | 'gram' | 'liter' | 'pack' | 'tray';

export const UNIT_IDS = [
  'unit',
  'kg',
  'gram',
  'liter',
  'pack',
  'tray',
] as const satisfies readonly UnitId[];

export type ItemStatus = 'toBuy' | 'bought' | 'missing';

export const INK_IDS = ['blue', 'green', 'purple', 'sepia', 'teal', 'black'] as const;
export type InkId = (typeof INK_IDS)[number];

export const inkCss = (ink: InkId) => `var(--ink-${ink})`;

/** The ink id back from its CSS value ("var(--ink-green)" → "green"). */
export function inkFromCss(css: string): InkId {
  const id = /^var\(--ink-([a-z]+)\)$/.exec(css)?.[1];
  return INK_IDS.find((ink) => ink === id) ?? 'blue';
}

export interface Member {
  id: string;
  name: string;
  /** CSS color of this member's ink. */
  ink: string;
}

export interface Item {
  id: string;
  listId: string;
  name: string;
  quantity: number;
  unit: UnitId;
  department: DepartmentId;
  status: ItemStatus;
  addedBy: string;
  /** Epoch milliseconds. */
  createdAt: number;
  updatedAt: number;
  /** Set when the item arrived from another phone, so it is written in on screen. */
  arrivedAt?: number;
}

export interface ShoppingList {
  id: string;
  name: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: number;
}

/** What the household taught the app about a product (keyed by normalized name). */
export interface ProductMemory {
  key: string;
  /** The name as last written, for autocomplete and suggestions (the key is normalized). */
  displayName?: string;
  department?: DepartmentId;
  unit?: UnitId;
  timesAdded: number;
  lastAddedAt: number;
  /** A staple ("קבוע"): one tap puts all staples back on the list. */
  isStaple?: boolean;
  stapleQuantity?: number;
  /** When it was crossed out as bought (epoch ms), oldest first; at most MAX_PURCHASES. */
  purchases?: number[];
  /** "Not now": no suggestion before this time. */
  snoozedUntil?: number;
  /** "Don't suggest": never suggested again. */
  neverSuggest?: boolean;
}

/** One product in an archived trip. */
export interface TripItem {
  name: string;
  quantity: number;
  unit: UnitId;
  department: DepartmentId;
  addedBy: string;
}

/** A finished shopping trip, kept in the archive as an old note. */
export interface ShoppingTrip {
  id: string;
  listId: string;
  listName: string;
  finishedAt: number;
  finishedBy: string;
  bought: TripItem[];
  missing: TripItem[];
}
