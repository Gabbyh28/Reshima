import { DEFAULT_DEPARTMENT_ORDER, type DepartmentId } from '../departments/departments';
import type { Item } from '../types';
import { groupByDepartment } from './grouping';

let seq = 0;
const make = (department: DepartmentId, status: Item['status'] = 'toBuy'): Item => {
  seq += 1;
  return {
    id: `i${seq}`,
    listId: 'main',
    name: `item ${seq}`,
    quantity: 1,
    unit: 'unit',
    department,
    status,
    addedBy: 'm',
    createdAt: seq,
    updatedAt: seq,
  };
};

describe('groupByDepartment', () => {
  it('follows the department order and skips empty departments', () => {
    const items = [make('snacks'), make('produce'), make('dairy')];
    const groups = groupByDepartment(items, DEFAULT_DEPARTMENT_ORDER);
    expect(groups.map((g) => g.department)).toEqual(['produce', 'dairy', 'snacks']);
  });

  it('respects a custom order', () => {
    const items = [make('produce'), make('dairy')];
    const groups = groupByDepartment(items, ['dairy', 'produce']);
    expect(groups.map((g) => g.department)).toEqual(['dairy', 'produce']);
  });

  it('puts departments missing from a custom order at the end', () => {
    const groups = groupByDepartment([make('pets'), make('dairy')], ['dairy']);
    expect(groups.map((g) => g.department)).toEqual(['dairy', 'pets']);
  });

  it('sinks bought items to the bottom and keeps insertion order otherwise', () => {
    const a = make('produce', 'bought');
    const b = make('produce');
    const c = make('produce', 'missing');
    const d = make('produce');
    const [group] = groupByDepartment([a, b, c, d], DEFAULT_DEPARTMENT_ORDER);
    expect(group?.items.map((i) => i.id)).toEqual([b.id, c.id, d.id, a.id]);
  });

  it('does not mutate the input array', () => {
    const items = [make('produce', 'bought'), make('produce')];
    const before = items.map((i) => i.id);
    groupByDepartment(items, DEFAULT_DEPARTMENT_ORDER);
    expect(items.map((i) => i.id)).toEqual(before);
  });
});
