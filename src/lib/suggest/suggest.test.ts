import type { ProductMemory } from '../types';
import { completions, frecency } from './autocomplete';
import { DAY_MS, dueSuggestions, medianInterval, snoozeUntil } from './due';
import {
  mergePurchases,
  normalizePurchases,
  recordPurchase,
  SAME_TRIP_MS,
  undoPurchase,
} from './purchases';
import { splitStaples } from './staples';

const NOW = Date.parse('2027-01-31T10:00:00Z');
const daysAgo = (days: number) => NOW - days * DAY_MS;

const memory = (key: string, fields: Partial<ProductMemory> = {}): ProductMemory => ({
  key,
  displayName: key,
  timesAdded: 1,
  lastAddedAt: daysAgo(1),
  ...fields,
});

describe('purchase history', () => {
  it('folds purchases of the same trip into one and keeps the newest twelve', () => {
    const hour = 60 * 60 * 1000;
    expect(normalizePurchases([daysAgo(2), daysAgo(2) + hour, daysAgo(9)])).toEqual([
      daysAgo(9),
      daysAgo(2) + hour,
    ]);
    const many = Array.from({ length: 20 }, (_, i) => daysAgo(i * 3));
    expect(normalizePurchases(many)).toHaveLength(12);
    expect(normalizePurchases(many)[11]).toBe(NOW);
  });

  it('records a purchase, and a quick undo takes it back', () => {
    const once = recordPurchase([daysAgo(7)], NOW);
    expect(once).toEqual([daysAgo(7), NOW]);
    expect(recordPurchase(once, NOW + SAME_TRIP_MS / 2)).toHaveLength(2);
    expect(undoPurchase(once, NOW + 60_000)).toEqual([daysAgo(7)]);
    // A day later, un-crossing is not an undo of that purchase.
    expect(undoPurchase(once, NOW + DAY_MS)).toEqual(once);
  });

  it('two phones keep both histories', () => {
    expect(mergePurchases([daysAgo(10), daysAgo(3)], [daysAgo(6), daysAgo(3)])).toEqual([
      daysAgo(10),
      daysAgo(6),
      daysAgo(3),
    ]);
  });
});

describe('autocomplete', () => {
  const memories = [
    memory('חלב', { timesAdded: 20, lastAddedAt: daysAgo(2) }),
    memory('חלה', { timesAdded: 2, lastAddedAt: daysAgo(60) }),
    memory('חלבה', { timesAdded: 1, lastAddedAt: daysAgo(200) }),
    memory('שוקו חלב', { timesAdded: 6 }),
    memory('גבינה צהובה', { timesAdded: 4 }),
    memory('לחם', { timesAdded: 30 }),
  ];

  it('ranks names that start with the text by how often and how lately they are written', () => {
    expect(completions('חל', memories, new Set(), NOW).map((m) => m.key)).toEqual([
      'חלב',
      'חלה',
      'חלבה',
      'שוקו חלב',
    ]);
  });

  it('finds a later word too, and leaves out what is already on the list', () => {
    expect(completions('צה', memories, new Set(), NOW).map((m) => m.key)).toEqual(['גבינה צהובה']);
    expect(completions('חל', memories, new Set(['חלב']), NOW).map((m) => m.key)).toEqual([
      'חלה',
      'חלבה',
      'שוקו חלב',
    ]);
  });

  it('ignores spelling noise and offers nothing for empty text or an exact match', () => {
    expect(completions('  ', memories, new Set(), NOW)).toEqual([]);
    expect(completions('לחם', memories, new Set(), NOW)).toEqual([]);
    expect(completions('חָל', memories, new Set(), NOW)[0]?.key).toBe('חלב');
  });

  it('forgets slowly: the same use counts half after a month', () => {
    const fresh = frecency(memory('x', { timesAdded: 4, lastAddedAt: NOW }), NOW);
    const old = frecency(memory('x', { timesAdded: 4, lastAddedAt: daysAgo(30) }), NOW);
    expect(old).toBeCloseTo(fresh / 2);
  });
});

describe('smart suggestions', () => {
  const weekly = [daysAgo(31), daysAgo(24), daysAgo(17), daysAgo(10)];

  it('needs at least three purchases and takes the median gap', () => {
    expect(medianInterval([daysAgo(10), daysAgo(5)])).toBeUndefined();
    expect(medianInterval([daysAgo(20), daysAgo(15), daysAgo(10)])).toBe(5 * DAY_MS);
    // One long gap (a holiday) does not move the median.
    expect(medianInterval([daysAgo(60), daysAgo(25), daysAgo(20), daysAgo(15), daysAgo(10)])).toBe(
      5 * DAY_MS,
    );
  });

  it('suggests a product once 1.3 times its usual gap has passed', () => {
    const milk = memory('חלב', { purchases: [daysAgo(19), daysAgo(14), daysAgo(9), daysAgo(7)] });
    // Gaps 5, 5, 2 → median 5 days; 7 days since the last purchase ≥ 6.5.
    const [due] = dueSuggestions([milk], new Set(), NOW);
    expect(due).toMatchObject({ intervalDays: 5, elapsedDays: 7 });
    // Six days would be too early.
    const early = memory('חלב', { purchases: [daysAgo(18), daysAgo(13), daysAgo(8), daysAgo(6)] });
    expect(dueSuggestions([early], new Set(), NOW)).toEqual([]);
  });

  it('skips products on a list, snoozed or silenced, and puts the most overdue first', () => {
    const eggs = memory('ביצים', { purchases: weekly }); // 10 days / 7 usual
    const bread = memory('לחם', { purchases: [daysAgo(12), daysAgo(9), daysAgo(6), daysAgo(3)] });
    const butter = memory('חמאה', { purchases: weekly, neverSuggest: true });
    const cheese = memory('גבינה', { purchases: weekly, snoozedUntil: NOW + DAY_MS });
    const coffee = memory('קפה', { purchases: weekly });
    const due = dueSuggestions([eggs, bread, butter, cheese, coffee], new Set(['קפה']), NOW);
    expect(due.map((d) => d.memory.key)).toEqual(['ביצים']);

    const oldBread = memory('לחם', {
      purchases: [daysAgo(15), daysAgo(12), daysAgo(9), daysAgo(6)],
    });
    expect(dueSuggestions([eggs, oldBread], new Set(), NOW).map((d) => d.memory.key)).toEqual([
      'לחם',
      'ביצים',
    ]);
  });

  it('"not now" waits half the usual gap, at least a day', () => {
    const [due] = dueSuggestions([memory('ביצים', { purchases: weekly })], new Set(), NOW);
    if (!due) throw new Error('expected a suggestion');
    expect(snoozeUntil(due, NOW)).toBe(NOW + 3.5 * DAY_MS);
  });
});

describe('staples', () => {
  it('splits staples into the ones to add and the ones already on the list', () => {
    const memories = [
      memory('חלב', { isStaple: true }),
      memory('לחם', { isStaple: true }),
      memory('ביצים', { isStaple: true }),
      memory('במבה'),
    ];
    const { missing, present } = splitStaples(memories, new Set(['לחם']));
    expect(missing.map((m) => m.key)).toEqual(['ביצים', 'חלב']);
    expect(present.map((m) => m.key)).toEqual(['לחם']);
  });
});
