import { DEFAULT_DEPARTMENT_ORDER } from '../departments/departments';
import { parseItems } from '../parser';
import type { Item } from '../types';
import { he } from '../../strings/he';
import { shareText } from './shareText';

let seq = 0;
const item = (fields: Partial<Item> & Pick<Item, 'name' | 'department'>): Item => {
  seq += 1;
  return {
    id: `i${seq}`,
    listId: 'l',
    quantity: 1,
    unit: 'unit',
    status: 'toBuy',
    addedBy: 'me',
    createdAt: seq,
    updatedAt: seq,
    ...fields,
  };
};

const items = [
  item({ name: 'חלב', department: 'dairy', quantity: 2 }),
  item({ name: 'עגבניות', department: 'produce', quantity: 1.5, unit: 'kg' }),
  item({ name: 'מלפפון', department: 'produce', quantity: 3 }),
  item({ name: 'לחם', department: 'bakery', status: 'bought' }),
  item({ name: 'גבינה צהובה', department: 'dairy', status: 'missing' }),
];
const text = shareText('סופר', items, DEFAULT_DEPARTMENT_ORDER, he);

describe('shareText', () => {
  it('writes what is left to buy, by department, as a chat message', () => {
    expect(text).toBe(
      [
        '🛒 *סופר:*',
        '',
        '*ירקות ופירות:*',
        '• עגבניות 1½ ק"ג',
        '• מלפפון 3',
        '',
        '*מוצרי חלב:*',
        '• חלב 2',
        '• גבינה צהובה',
      ].join('\n'),
    );
  });

  it('parses back to the same items when pasted into the app', () => {
    expect(parseItems(text).items.map((i) => `${i.name}|${i.quantity}|${i.unit}`)).toEqual([
      'עגבניות|1.5|kg',
      'מלפפון|3|unit',
      'חלב|2|unit',
      'גבינה צהובה|1|unit',
    ]);
  });
});
