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

export interface PrintDensity {
  columns: number;
  /** Height of one product row, in millimetres. */
  rowMm: number;
  fontPt: number;
}

/** Blank lines for handwritten additions at the end of the list. */
export const NOTE_LINES = 4;

/** A department heading takes about this many rows (text, rule and spacing). */
const HEADING_ROWS = 1.6;

/**
 * The column height left on an A4 page: 297mm minus the page margins (14 + 16) and the title
 * row (about 17mm), with room to spare for columns that do not come out perfectly even.
 */
const COLUMN_MM = (297 - 30 - 17) * 0.9;

/** From roomy to dense; the first that fits on one page wins. */
const DENSITIES: readonly PrintDensity[] = [
  { columns: 2, rowMm: 7, fontPt: 11 },
  { columns: 2, rowMm: 6, fontPt: 10 },
  { columns: 3, rowMm: 6, fontPt: 10 },
  { columns: 3, rowMm: 5.2, fontPt: 9 },
  { columns: 3, rowMm: 4.6, fontPt: 8.5 },
  { columns: 4, rowMm: 4.6, fontPt: 8 },
  { columns: 4, rowMm: 4.2, fontPt: 7.5 },
];

/** How tightly to print a page so that the whole list fits on one sheet of paper. */
export function printDensity(page: Pick<PrintPage, 'groups' | 'count'>): PrintDensity {
  const rows = page.count + (page.groups.length + 1) * HEADING_ROWS + NOTE_LINES;
  const densest = DENSITIES[DENSITIES.length - 1] as PrintDensity;
  return (
    DENSITIES.find((density) => (rows / density.columns) * density.rowMm <= COLUMN_MM) ?? densest
  );
}
