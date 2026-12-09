import type { Item, Member } from '../types';

/** Placeholder data for stage 1, replaced by the local database in stage 2. */
export const DEMO_MEMBERS: Member[] = [
  { id: 'ima', name: 'אמא', ink: 'var(--ink-blue)' },
  { id: 'aba', name: 'אבא', ink: 'var(--ink-green)' },
  { id: 'noa', name: 'נועה', ink: 'var(--ink-purple)' },
  { id: 'yoav', name: 'יואב', ink: 'var(--ink-sepia)' },
];

const base = Date.UTC(2026, 11, 9, 8, 0);
let order = 0;
const item = (
  name: string,
  quantity: number,
  unit: Item['unit'],
  department: Item['department'],
  addedBy: string,
  status: Item['status'] = 'toBuy',
): Item => {
  order += 1;
  return {
    id: `demo-${order}`,
    listId: 'main',
    name,
    quantity,
    unit,
    department,
    status,
    addedBy,
    createdAt: base + order * 60_000,
  };
};

export const DEMO_ITEMS: Item[] = [
  item('עגבניות', 1, 'kg', 'produce', 'ima'),
  item('מלפפון', 6, 'unit', 'produce', 'ima', 'bought'),
  item('בננות', 1.5, 'kg', 'produce', 'noa'),
  item('אבוקדו', 3, 'unit', 'produce', 'aba', 'missing'),
  item('חלב 3%', 2, 'liter', 'dairy', 'ima'),
  item('קוטג׳ 5%', 2, 'unit', 'dairy', 'yoav'),
  item('יוגורט Danone', 4, 'unit', 'dairy', 'noa', 'bought'),
  item('חזה עוף', 1, 'kg', 'meat', 'aba'),
  item('ביצים', 1, 'tray', 'dairy', 'ima'),
  item('לחם מלא', 1, 'unit', 'bakery', 'aba'),
  item('פסטה', 2, 'pack', 'dryGoods', 'yoav'),
  item('אורז', 1, 'kg', 'dryGoods', 'ima', 'bought'),
  item('קוקה קולה Zero', 6, 'unit', 'drinks', 'yoav'),
  item('במבה', 3, 'pack', 'snacks', 'noa'),
  item('נייר טואלט', 1, 'pack', 'cleaning', 'aba', 'missing'),
  item('משחת שיניים', 2, 'unit', 'hygiene', 'ima'),
];
