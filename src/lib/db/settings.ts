import {
  DEFAULT_DEPARTMENT_ORDER,
  DEPARTMENT_IDS,
  type DepartmentId,
} from '../departments/departments';
import type { Member } from '../types';
import { db } from './db';
import { enqueue } from './outbox';
import type { SyncTable } from '../sync/remote';

/** Every setting with its type and default. Add new settings here. */
export interface Settings {
  departmentOrder: DepartmentId[];
  collapsedDepartments: DepartmentId[];
  activeListId: string | null;
  me: Member;
  /** The household this device syncs with; `null` while local-only. */
  householdId: string | null;
  /** Server `updated_at` of the newest row pulled, per table (the catch-up cursor). */
  syncCursors: Partial<Record<SyncTable, string>>;
}

export const DEFAULT_SETTINGS: Settings = {
  departmentOrder: [...DEFAULT_DEPARTMENT_ORDER],
  collapsedDepartments: [],
  activeListId: null,
  me: { id: 'me', name: 'אני', ink: 'var(--ink-blue)' },
  householdId: null,
  syncCursors: {},
};

/** The family's department order is shared through the household. */
export async function saveDepartmentOrder(order: DepartmentId[]): Promise<void> {
  await db.transaction('rw', db.settings, db.outbox, async () => {
    await setSetting('departmentOrder', order);
    await enqueue({ kind: 'setDepartmentOrder', order });
  });
}

export async function getSetting<K extends keyof Settings>(key: K): Promise<Settings[K]> {
  const row = await db.settings.get(key);
  return row ? (row.value as Settings[K]) : DEFAULT_SETTINGS[key];
}

export async function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  await db.settings.put({ key, value });
}

/** A stored order may predate new departments; append any that are missing. */
export function completeDepartmentOrder(order: readonly DepartmentId[]): DepartmentId[] {
  const known = order.filter((id) => DEPARTMENT_IDS.includes(id));
  return [...known, ...DEPARTMENT_IDS.filter((id) => !known.includes(id))];
}

export async function toggleCollapsed(department: DepartmentId): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const collapsed = await getSetting('collapsedDepartments');
    await setSetting(
      'collapsedDepartments',
      collapsed.includes(department)
        ? collapsed.filter((d) => d !== department)
        : [...collapsed, department],
    );
  });
}
