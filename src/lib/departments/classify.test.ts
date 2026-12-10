import { classifyProduct } from './classify';

describe('classifyProduct', () => {
  it.each([
    ['חלב', 'dairy'],
    ['חלב 3%', 'dairy'],
    ['חָלָב', 'dairy'],
    ['קוטג׳ 5%', 'dairy'],
    ["קוטג' 5%", 'dairy'],
    ['יוגורט Danone', 'dairy'],
    ['עגבניות שרי', 'produce'],
    ['תפוחי אדמה', 'produce'],
    ['שוקולד חלב', 'snacks'],
    ['חזה עוף', 'meat'],
    ['פילה סלמון', 'fish'],
    ['לחם מלא', 'bakery'],
    ['קוקה קולה Zero', 'drinks'],
    ['נייר טואלט', 'cleaning'],
    ['משחת שיניים', 'hygiene'],
    ['חיתולים', 'baby'],
    ['אוכל לחתולים', 'pets'],
    ['פיצה קפואה', 'frozen'],
    ['טונה', 'canned'],
    ['פסטה', 'dryGoods'],
    ['מלפפונים חמוצים', 'canned'],
    ['קישואים', 'produce'],
    // Where it is kept beats what it is.
    ['תירס בשימורים', 'canned'],
    ['אפונה בשימורים', 'canned'],
    ['שניצל קפוא', 'frozen'],
    ['ירקות קפואים', 'frozen'],
    ['תירס', 'produce'],
    ['בולגרית', 'dairy'],
    // Plene spelling variants of dictionary words.
    ['עגבנייה', 'produce'],
    ['גבינה לבנה', 'dairy'],
  ])('%s → %s', (name, department) => {
    expect(classifyProduct(name)).toBe(department);
  });

  it('returns undefined for unknown products and empty names', () => {
    expect(classifyProduct('מברג חשמלי')).toBeUndefined();
    expect(classifyProduct('   ')).toBeUndefined();
  });
});
