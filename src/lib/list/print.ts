import type { DepartmentId } from '../departments/departments';
import type { Item, ShoppingList } from '../types';
import { groupByDepartment, type DepartmentGroup } from './grouping';

export interface PrintPage {
  list: ShoppingList;
  groups: DepartmentGroup[];
  count: number;
}

/**
 * One printed page per chosen list (in tab order), grouped by department in the household's
 * order. Lists with nothing left to print are skipped.
 */
export function printPages(
  lists: readonly ShoppingList[],
  items: readonly Item[],
  order: readonly DepartmentId[],
  { listIds, includeBought }: { listIds: readonly string[]; includeBought: boolean },
): PrintPage[] {
  return lists
    .filter((list) => listIds.includes(list.id))
    .map((list) => {
      const printed = items.filter(
        (item) => item.listId === list.id && (includeBought || item.status !== 'bought'),
      );
      return { list, groups: groupByDepartment(printed, order), count: printed.length };
    })
    .filter((page) => page.count > 0);
}
