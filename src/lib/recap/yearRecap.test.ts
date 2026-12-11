import type { ShoppingTrip, TripItem } from '../types';
import { recapYears, yearRecap } from './yearRecap';

const item = (name: string, fields: Partial<TripItem> = {}): TripItem => ({
  name,
  quantity: 1,
  unit: 'unit',
  department: 'dairy',
  addedBy: 'mom',
  ...fields,
});

let seq = 0;
const trip = (
  date: string,
  bought: TripItem[],
  missing: TripItem[] = [],
  finishedBy = 'mom',
): ShoppingTrip => {
  seq += 1;
  return {
    id: `t${seq}`,
    listId: 'l',
    listName: 'סופר',
    finishedAt: new Date(`${date}T18:00:00`).getTime(),
    finishedBy,
    bought,
    missing,
  };
};

// 2026-03-06 and 2026-03-13 are Fridays; 2026-07-07 is a Tuesday.
const trips = [
  trip('2026-03-06', [
    item('חלב'),
    item('עגבניות', { department: 'produce', unit: 'kg', quantity: 2 }),
  ]),
  trip(
    '2026-03-13',
    [item('חלב'), item('חלב'), item('במבה', { addedBy: 'kid', department: 'snacks' })],
    [item('קוטג׳')],
    'dad',
  ),
  trip(
    '2026-07-07',
    [
      item('חלב'),
      item('לחם', { department: 'bakery', addedBy: 'kid' }),
      item('לחם', { department: 'bakery', addedBy: 'kid' }),
    ],
    [item('קוטג׳')],
  ),
  trip('2025-12-30', [item('יין', { department: 'drinks' })]),
];

describe('yearRecap', () => {
  const recap = yearRecap(trips, 2026);

  it('counts the year only', () => {
    expect(recap.trips).toBe(3);
    expect(recap.itemsBought).toBe(8);
    expect(recap.distinctProducts).toBe(4);
  });

  it('ranks products by the trips they were bought in, not by lines', () => {
    expect(recap.topProducts[0]).toEqual({ name: 'חלב', trips: 3 });
    expect(recap.topProducts.map((p) => p.name)).toContain('לחם');
  });

  it('finds the busiest month, the shopping day and the people', () => {
    expect(recap.busiestMonth).toEqual({ month: 2, trips: 2 });
    expect(recap.favoriteWeekday).toEqual({ weekday: 5, trips: 2 });
    expect(recap.topShopper).toEqual({ id: 'mom', count: 2 });
    expect(recap.topWriter).toEqual({ id: 'mom', count: 5 });
    expect(recap.topDepartment).toEqual({ department: 'dairy', items: 4 });
  });

  it('names what was missing more than once, and weighs the vegetables', () => {
    expect(recap.elusive).toEqual({ name: 'קוטג׳', trips: 2 });
    expect(recap.produceKg).toBe(2);
  });

  it('lists the years with trips, newest first, and copes with an empty year', () => {
    expect(recapYears(trips)).toEqual([2026, 2025]);
    const empty = yearRecap(trips, 2020);
    expect(empty.trips).toBe(0);
    expect(empty.topProducts).toEqual([]);
    expect(empty.topShopper).toBeUndefined();
    expect(empty.elusive).toBeUndefined();
  });
});
