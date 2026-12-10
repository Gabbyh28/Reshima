import { cleanPastedText, parseItems } from './index';

const summary = (text: string) =>
  parseItems(text).items.map((item) => `${item.name}|${item.quantity}|${item.unit}`);

describe('parseItems: lists pasted from WhatsApp', () => {
  it.each<[string, string, string[]]>([
    [
      'a copied message (iPhone) with a title line, bullets, emoji and bold',
      `[10/12/2026, 14:03] אמא: צריך מהסופר:
- חלב 3
- 2 לחם
• עגבניות קילו
✅ שמן זית
🥒 מלפפונים
*קפה שחור*`,
      [
        'חלב|3|unit',
        'לחם|2|unit',
        'עגבניות|1|kg',
        'שמן זית|1|unit',
        'מלפפון|1|unit',
        'קפה שחור|1|unit',
      ],
    ],
    [
      'Android copy: "date, time - name:" and a numbered list',
      `10.12.2026, 14:05 - אבא: תקני גם
1. במבה
2. ביסלי 3
3. נייר טואלט`,
      ['במבה|1|unit', 'ביסלי|3|unit', 'נייר טואלט|1|unit'],
    ],
    [
      'several messages, check boxes and a media placeholder',
      `[14:02, 10/12/2026] דנה: ביצים
[14:02, 10/12/2026] דנה: <המדיה לא נכללה>
[14:03, 10/12/2026] דנה: [ ] 2 ק"ג תפוחי אדמה
[14:03, 10/12/2026] דנה: נגמרו המגבונים`,
      ['ביצים|1|unit', 'תפוחי אדמה|2|kg', 'המגבונים|1|unit'],
    ],
    ['one name per line', 'חלב\nלחם\nביצים', ['חלב|1|unit', 'לחם|1|unit', 'ביצים|1|unit']],
  ])('%s', (_name, text, expected) => {
    expect(summary(text)).toEqual(expected);
  });

  it('keeps a lone "3. חלב" as three: numbering needs counting lines', () => {
    expect(summary('3. חלב\nלחם')).toEqual(['חלב|3|unit', 'לחם|1|unit']);
  });

  it('leaves typed single-line text alone', () => {
    expect(cleanPastedText('2 ק"ג עגבניות, חלב')).toBe('2 ק"ג עגבניות, חלב');
  });
});
