import { parseQuantityInput, stepQuantity } from './quantity';

describe('stepQuantity', () => {
  it('steps by the unit and stops at the minimum', () => {
    expect(stepQuantity(1, 'unit', 1)).toBe(2);
    expect(stepQuantity(1, 'unit', -1)).toBe(1);
    expect(stepQuantity(1, 'kg', 1)).toBe(1.5);
    expect(stepQuantity(0.5, 'kg', -1)).toBe(0.5);
    expect(stepQuantity(200, 'gram', -1)).toBe(100);
    expect(stepQuantity(0.3, 'kg', 1)).toBe(0.8);
  });
});

describe('parseQuantityInput', () => {
  it.each([
    ['2', 2],
    [' 12 ', 12],
    ['1.5', 1.5],
    ['1,5', 1.5],
    ['½', 0.5],
    ['1½', 1.5],
    ['2 ¼', 2.25],
  ])('%s → %s', (input, expected) => {
    expect(parseQuantityInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '0', '-1', '1.2.3', '99999'])('rejects %j', (input) => {
    expect(parseQuantityInput(input)).toBeNull();
  });
});
