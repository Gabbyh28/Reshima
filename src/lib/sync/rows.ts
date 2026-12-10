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
  type ShoppingTrip,
  type TripItem,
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
  display_name: z.string().min(1).nullable().optional(),
  is_staple: z.boolean().optional(),
  staple_quantity: z.coerce.number().positive().nullable().optional(),
  purchases: z.array(timestamp).optional(),
  snoozed_until: nullableTimestamp,
  never_suggest: z.boolean().optional(),
  updated_at: timestamp,
});
export type MemoryRow = z.infer<typeof MemoryRowSchema>;

const TripItemSchema = z.object({
  name: z.string().min(1).max(80),
  quantity: z.number().positive(),
  unit: z.enum(UNIT_IDS),
  department: z.enum(DEPARTMENT_IDS),
  addedBy: z.string(),
});

export const TripRowSchema = z.object({
  id: z.string().uuid(),
  household_id: z.string().uuid(),
  list_id: z.string().uuid(),
  list_name: z.string().min(1),
  finished_by: z.string().uuid().nullable(),
  finished_at: timestamp,
  items: z.object({
    bought: z.array(TripItemSchema).max(1000),
    missing: z.array(TripItemSchema).max(1000),
  }),
  updated_at: timestamp,
});
export type TripRow = z.infer<typeof TripRowSchema>;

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
    ...(row.display_name ? { displayName: row.display_name } : {}),
    ...(row.department ? { department: row.department } : {}),
    ...(row.unit ? { unit: row.unit } : {}),
    timesAdded: row.times_added,
    lastAddedAt: row.last_added_at ? ms(row.last_added_at) : 0,
    ...(row.is_staple ? { isStaple: true } : {}),
    ...(row.staple_quantity ? { stapleQuantity: row.staple_quantity } : {}),
    ...(row.purchases?.length ? { purchases: row.purchases.map(ms).sort((a, b) => a - b) } : {}),
    ...(row.snoozed_until ? { snoozedUntil: ms(row.snoozed_until) } : {}),
    ...(row.never_suggest ? { neverSuggest: true } : {}),
  };
}

export function memoryToRow(memory: ProductMemory, householdId: string) {
  return {
    household_id: householdId,
    key: memory.key,
    display_name: memory.displayName ?? null,
    department: memory.department ?? null,
    unit: memory.unit ?? null,
    times_added: memory.timesAdded,
    last_added_at: iso(memory.lastAddedAt),
    is_staple: memory.isStaple ?? false,
    staple_quantity: memory.stapleQuantity ?? null,
    purchases: (memory.purchases ?? []).map(iso),
    snoozed_until: memory.snoozedUntil ? iso(memory.snoozedUntil) : null,
    never_suggest: memory.neverSuggest ?? false,
  };
}

export function tripFromRow(row: TripRow): ShoppingTrip {
  return {
    id: row.id,
    listId: row.list_id,
    listName: row.list_name,
    finishedAt: ms(row.finished_at),
    finishedBy: row.finished_by ?? 'unknown',
    bought: row.items.bought,
    missing: row.items.missing,
  };
}

/** Plain JSON for the jsonb column. */
const tripItemJson = (item: TripItem): Record<string, string | number> => ({
  name: item.name,
  quantity: item.quantity,
  unit: item.unit,
  department: item.department,
  addedBy: item.addedBy,
});

export function tripToRow(trip: ShoppingTrip, householdId: string) {
  return {
    id: trip.id,
    household_id: householdId,
    list_id: trip.listId,
    list_name: trip.listName,
    finished_at: iso(trip.finishedAt),
    items: { bought: trip.bought.map(tripItemJson), missing: trip.missing.map(tripItemJson) },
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
