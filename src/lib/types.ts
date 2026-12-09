import type { DepartmentId } from './departments/departments';

export type UnitId = 'unit' | 'kg' | 'gram' | 'liter' | 'pack' | 'tray';

export type ItemStatus = 'toBuy' | 'bought' | 'missing';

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
}
