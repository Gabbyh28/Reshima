import type { DepartmentId } from '../departments/departments';
import type { Item, ItemStatus } from '../types';

export interface DepartmentGroup {
  department: DepartmentId;
  items: Item[];
}

const STATUS_RANK: Record<ItemStatus, number> = { toBuy: 0, missing: 0, bought: 1 };

/**
 * Groups items by department in the given order, skipping empty departments.
 * Inside a department, bought items sink to the bottom; otherwise insertion order is kept.
 */
export function groupByDepartment(
  items: readonly Item[],
  order: readonly DepartmentId[],
): DepartmentGroup[] {
  const buckets = new Map<DepartmentId, Item[]>();
  for (const item of items) {
    const bucket = buckets.get(item.department);
    if (bucket) bucket.push(item);
    else buckets.set(item.department, [item]);
  }

  const groups: DepartmentGroup[] = [];
  for (const department of order) {
    const bucket = buckets.get(department);
    if (!bucket) continue;
    bucket.sort(
      (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.createdAt - b.createdAt,
    );
    groups.push({ department, items: bucket });
  }
  // Departments missing from a custom order still show, at the end.
  for (const [department, bucket] of buckets) {
    if (!order.includes(department)) groups.push({ department, items: bucket });
  }
  return groups;
}
