import {
  DEFAULT_DEPARTMENT_ORDER,
  DEPARTMENT_IDS,
  type DepartmentId,
} from '../departments/departments';
import type { Member } from '../types';
import { db } from './db';
import { enqueue } from './outbox';
import type { SyncTable } from '../sync/remote';
import type { TextSize, ThemeId } from '../theme/themes';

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
  /** How the note looks on this device; "auto" switches to night paper with the system. */
  theme: ThemeId | 'auto';
  textSize: TextSize;
  /** Plain letters instead of handwriting. */
  readableFont: boolean;
  /** The list this device is shopping from ("I'm at the store"), or null. */
  shoppingListId: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  departmentOrder: [...DEFAULT_DEPARTMENT_ORDER],
  collapsedDepartments: [],
  activeListId: null,
  me: { id: 'me', name: 'אני', ink: 'var(--ink-blue)' },
  householdId: null,
  syncCursors: {},
  theme: 'auto',
  textSize: 'normal',
  readableFont: false,
  shoppingListId: null,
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

/** My name and ink on this device (and in the members list, so my items repaint at once). */
export async function saveMe(me: Member): Promise<void> {
  await db.transaction('rw', db.settings, db.members, async () => {
    await setSetting('me', me);
    if (await db.members.get(me.id)) await db.members.put(me);
  });
}
