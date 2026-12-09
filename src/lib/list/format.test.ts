import { formatQuantity } from './format';

describe('formatQuantity', () => {
  it.each([
    [1, '1'],
    [12, '12'],
    [0.5, '½'],
    [1.5, '1½'],
    [2.25, '2¼'],
    [0.75, '¾'],
    [1.2, '1.2'],
    [0.333333, '0.33'],
  ])('%s → %s', (input, expected) => {
    expect(formatQuantity(input)).toBe(expected);
  });
});
