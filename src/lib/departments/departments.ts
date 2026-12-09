export const DEPARTMENT_IDS = [
  'produce',
  'dairy',
  'meat',
  'fish',
  'bakery',
  'dryGoods',
  'canned',
  'frozen',
  'drinks',
  'snacks',
  'cleaning',
  'hygiene',
  'baby',
  'pets',
  'other',
] as const;

export type DepartmentId = (typeof DEPARTMENT_IDS)[number];

/** The default supermarket order; households can reorder it later. */
export const DEFAULT_DEPARTMENT_ORDER: readonly DepartmentId[] = DEPARTMENT_IDS;
