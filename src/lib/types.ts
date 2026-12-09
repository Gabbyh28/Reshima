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
  department?: DepartmentId;
  unit?: UnitId;
  timesAdded: number;
  lastAddedAt: number;
}
