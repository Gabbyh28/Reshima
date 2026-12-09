import { cleanName, normalizeName } from './normalize';

describe('normalizeName', () => {
  it.each([
    ['חָלָב', 'חלב'],
    ['  קוטג׳   5% ', "קוטג' 5%"],
    ['ק״ג', 'ק"ג'],
    ['Coca-Cola ZERO', 'coca cola zero'],
    ['1.5 ליטר.', '1.5 ליטר'],
    ['חלב.לחם', 'חלב לחם'],
    ['בצל, שום; ופלפל!', 'בצל שום ופלפל'],
  ])('%j → %j', (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });
});

describe('cleanName', () => {
  it('trims and collapses spaces but keeps the letters as typed', () => {
    expect(cleanName('  Coca   Cola ')).toBe('Coca Cola');
  });
});
