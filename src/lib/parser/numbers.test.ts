import { normalizeName } from '../text/normalize';
import { readNumber } from './numbers';

const read = (text: string) => readNumber(normalizeName(text).split(' '), 0);

describe('readNumber', () => {
  it.each([
    ['אחד', 1],
    ['אחת', 1],
    ['שניים', 2],
    ['שתיים', 2],
    ['שני', 2],
    ['שתי', 2],
    ['שְׁלוֹשָׁה', 3],
    ['שלוש', 3],
    ['ארבע', 4],
    ['חמישה', 5],
    ['שש', 6],
    ['שבעה', 7],
    ['שמונה', 8],
    ['תשע', 9],
    ['עשרה', 10],
    ['עשר', 10],
    ['אחד עשר', 11],
    ['אחת עשרה', 11],
    ['שנים עשר', 12],
    ['שתים עשרה', 12],
    ['שלוש עשרה', 13],
    ['תשעה עשר', 19],
    ['עשרים', 20],
    ['עשרים ואחד', 21],
    ['עשרים ושתיים', 22],
    ['שלושים וחמש', 35],
    ['מאה', 100],
    ['מאתיים', 200],
    ['שלוש מאות', 300],
    ['חמש מאות וחמישים', 550],
    ['חצי', 0.5],
    ['רבע', 0.25],
    ['זוג', 2],
    ['תריסר', 12],
    ['שניים וחצי', 2.5],
    ['3', 3],
    ['1.5', 1.5],
    ['2 וחצי', 2.5],
  ])('%s → %s', (text, value) => {
    expect(read(text)?.value).toBe(value);
  });

  it('reports how many words it used', () => {
    expect(read('שלוש עשרה ביצים')).toEqual({ value: 13, length: 2 });
    expect(read('עשרים ואחד מלפפונים')).toEqual({ value: 21, length: 2 });
    expect(read('שני ליטר')).toEqual({ value: 2, length: 1 });
  });

  it('does not read non-numbers', () => {
    expect(read('חלב')).toBeNull();
    expect(read('')).toBeNull();
    expect(read('עשרים')?.length).toBe(1);
  });

  it('does not treat a following "עשר" as a teen after tens', () => {
    expect(read('עשרים ושלוש')).toEqual({ value: 23, length: 2 });
  });
});
