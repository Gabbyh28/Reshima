import type { DepartmentId } from '../departments/departments';
import type { Item, ShoppingList } from '../types';
import { printDensity, printPages } from './print';

const list = (id: string, name: string, sortOrder: number): ShoppingList => ({
  id,
  name,
  isDefault: sortOrder === 0,
  sortOrder,
  createdAt: 0,
});

let seq = 0;
const item = (listId: string, department: DepartmentId, status: Item['status'] = 'toBuy'): Item => {
  seq += 1;
  return {
    id: `i${seq}`,
    listId,
    name: `מוצר ${seq}`,
    quantity: 1,
    unit: 'unit',
    department,
    status,
    addedBy: 'me',
    createdAt: seq,
    updatedAt: seq,
  };
};

const ORDER: DepartmentId[] = ['produce', 'dairy', 'bakery'];
const DEPARTMENTS: DepartmentId[] = [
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
];

const pageWith = (count: number, departments = DEPARTMENTS.length) => {
  const items = Array.from({ length: count }, (_, i) =>
    item('a', DEPARTMENTS[i % departments] as DepartmentId),
  );
  const [page] = printPages([list('a', 'ראשית', 0)], items, DEPARTMENTS, {
    listIds: ['a'],
    includeBought: false,
  });
  if (!page) throw new Error('no page');
  return page;
};

describe('printPages', () => {
  it('prints the chosen lists in tab order, by department, leaving out what was bought', () => {
    const lists = [list('b', 'פארם', 1), list('a', 'ראשית', 0), list('c', 'שוק', 2)];
    const items = [
      item('a', 'dairy'),
      item('a', 'produce'),
      item('a', 'produce', 'bought'),
      item('b', 'bakery', 'missing'),
      item('c', 'produce'),
    ];
    const pages = printPages(lists, items, ORDER, { listIds: ['a', 'b'], includeBought: false });
    expect(pages.map((p) => [p.list.name, p.count])).toEqual([
      ['פארם', 1],
      ['ראשית', 2],
    ]);
    expect(pages[1]?.groups.map((g) => g.department)).toEqual(['produce', 'dairy']);

    const withBought = printPages(lists, items, ORDER, { listIds: ['a'], includeBought: true });
    expect(withBought[0]?.count).toBe(3);
  });

  it('skips lists with nothing to print', () => {
    expect(
      printPages([list('a', 'ראשית', 0)], [], ORDER, { listIds: ['a'], includeBought: false }),
    ).toEqual([]);
  });
});

describe('printDensity', () => {
  it('keeps a short list roomy, in two columns', () => {
    expect(printDensity(pageWith(16, 10))).toEqual({ columns: 2, rowMm: 7, fontPt: 11 });
  });

  it('packs a long list tighter so it still fits on one page', () => {
    const fifty = printDensity(pageWith(50));
    const hundred = printDensity(pageWith(100));
    expect(hundred.columns).toBeGreaterThanOrEqual(3);
    expect(hundred.rowMm).toBeLessThan(fifty.rowMm + (hundred.columns > fifty.columns ? 1 : 0.01));
    expect(hundred.fontPt).toBeGreaterThanOrEqual(8);
  });

  it('never goes below a readable size, even for a huge list', () => {
    const density = printDensity(pageWith(400));
    expect(density.fontPt).toBeGreaterThanOrEqual(7.5);
  });
});
