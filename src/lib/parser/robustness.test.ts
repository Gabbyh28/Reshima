import { UNIT_IDS } from '../types';
import { parseItems } from './index';

const VOCABULARY = [
  'חלב',
  'לחם',
  'ו',
  'וחצי',
  'חצי',
  'קילו',
  'גרם',
  'ליטר',
  'חבילת',
  'שקיות',
  'זבל',
  'שני',
  'שתי',
  'שלוש',
  'עשרה',
  'עשרים',
  'ואחד',
  'מאות',
  'גם',
  'ועוד',
  'של',
  'כמה',
  'x3',
  '2',
  '1.5',
  '0',
  '3%',
  ',',
  '.',
  '-',
  'וופל',
  'ויקס',
  'Danone',
  'מיץ',
  'לימון',
  'ביצים',
  'מגש',
  'זוג',
  '??',
  'ק"ג',
  '',
];

/** A small deterministic PRNG so failures are reproducible. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

describe('parseItems: robustness', () => {
  it('never throws and always returns well-formed items', () => {
    const next = random(42);
    for (let run = 0; run < 2000; run++) {
      const length = Math.floor(next() * 12);
      const text = Array.from(
        { length },
        () => VOCABULARY[Math.floor(next() * VOCABULARY.length)],
      ).join(next() < 0.5 ? ' ' : '');

      const { items } = parseItems(text);
      for (const item of items) {
        expect(item.name.trim(), text).not.toBe('');
        expect(Number.isFinite(item.quantity) && item.quantity > 0, text).toBe(true);
        expect(UNIT_IDS, text).toContain(item.unit);
        expect(item.confidence, text).toBeGreaterThanOrEqual(0);
        expect(item.confidence, text).toBeLessThanOrEqual(1);
      }
    }
  });
});
