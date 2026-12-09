import { z } from 'zod';
import { DEPARTMENT_IDS } from '../departments/departments';
import {
  INK_IDS,
  inkCss,
  UNIT_IDS,
  type Item,
  type Member,
  type ProductMemory,
  type ShoppingList,
} from '../types';

/**
 * Rows as the server sends them (REST and Realtime). Everything from the network is validated
 * here before it reaches IndexedDB; a row that does not fit is skipped, not trusted.
 */
const timestamp = z.string().min(1);
const nullableTimestamp = timestamp.nullable().optional();

export const ItemRowSchema = z.object({
  id: z.string().uuid(),
  household_id: z.string().uuid(),
  list_id: z.string().uuid(),
  name: z.string().min(1),
  // numeric arrives as a number over REST and sometimes as a string over Realtime.
  quantity: z.coerce.number().positive(),
  unit: z.enum(UNIT_IDS),
  department: z.enum(DEPARTMENT_IDS),
  status: z.enum(['toBuy', 'bought', 'missing']),
  added_by: z.string().uuid().nullable(),
  created_at: timestamp,
  updated_at: timestamp,
  deleted_at: nullableTimestamp,
});
export type ItemRow = z.infer<typeof ItemRowSchema>;

export const ListRowSchema = z.object({
  id: z.string().uuid(),
  household_id: z.string().uuid(),
  name: z.string().min(1),
  is_default: z.boolean(),
  sort_order: z.number().int(),
  created_at: timestamp,
  updated_at: timestamp,
  deleted_at: nullableTimestamp,
});
export type ListRow = z.infer<typeof ListRowSchema>;

export const MemoryRowSchema = z.object({
  household_id: z.string().uuid(),
  key: z.string().min(1),
  department: z.enum(DEPARTMENT_IDS).nullable(),
  unit: z.enum(UNIT_IDS).nullable(),
  times_added: z.number().int(),
  last_added_at: nullableTimestamp,
  updated_at: timestamp,
});
export type MemoryRow = z.infer<typeof MemoryRowSchema>;

export const ProfileRowSchema = z.object({
  id: z.string().uuid(),
  display_name: z.string().min(1),
  ink_color: z.enum(INK_IDS),
  household_id: z.string().uuid().nullable(),
  updated_at: timestamp,
});
export type ProfileRow = z.infer<typeof ProfileRowSchema>;

const ms = (iso: string) => Date.parse(iso);
const iso = (epoch: number) => new Date(epoch).toISOString();

export function itemFromRow(row: ItemRow): Item {
  return {
    id: row.id,
    listId: row.list_id,
    name: row.name,
    quantity: row.quantity,
    unit: row.unit,
    department: row.department,
    status: row.status,
    addedBy: row.added_by ?? 'unknown',
    createdAt: ms(row.created_at),
    updatedAt: ms(row.updated_at),
  };
}

export function itemToRow(item: Item, householdId: string) {
  return {
    id: item.id,
    household_id: householdId,
    list_id: item.listId,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    department: item.department,
    status: item.status,
    created_at: iso(item.createdAt),
    deleted_at: null,
  };
}

export function listFromRow(row: ListRow): ShoppingList {
  return {
    id: row.id,
    name: row.name,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
    createdAt: ms(row.created_at),
  };
}

export function listToRow(list: ShoppingList, householdId: string) {
  return {
    id: list.id,
    household_id: householdId,
    name: list.name,
    is_default: list.isDefault,
    sort_order: list.sortOrder,
    created_at: iso(list.createdAt),
  };
}

export function memoryFromRow(row: MemoryRow): ProductMemory {
  return {
    key: row.key,
    ...(row.department ? { department: row.department } : {}),
    ...(row.unit ? { unit: row.unit } : {}),
    timesAdded: row.times_added,
    lastAddedAt: row.last_added_at ? ms(row.last_added_at) : 0,
  };
}

export function memoryToRow(memory: ProductMemory, householdId: string) {
  return {
    household_id: householdId,
    key: memory.key,
    department: memory.department ?? null,
    unit: memory.unit ?? null,
    times_added: memory.timesAdded,
    last_added_at: iso(memory.lastAddedAt),
  };
}

export function memberFromRow(row: ProfileRow): Member {
  return { id: row.id, name: row.display_name, ink: inkCss(row.ink_color) };
}

/** Parses each row on its own: one bad row does not block the rest. */
export function parseRows<T>(schema: z.ZodType<T>, rows: readonly unknown[]): T[] {
  const out: T[] = [];
  for (const row of rows) {
    const parsed = schema.safeParse(row);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}
