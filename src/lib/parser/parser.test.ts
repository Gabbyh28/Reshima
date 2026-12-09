import { parseItems } from './index';

/** "name|quantity|unit" per item: compact and easy to read in a table. */
const summary = (text: string) =>
  parseItems(text).items.map((item) => `${item.name}|${item.quantity}|${item.unit}`);

describe('parseItems: sentences (typed and spoken)', () => {
  it.each<[string, string[]]>([
    // The example from the spec.
    [
      'שני ליטר חלב, שלושה מלפפונים, קילו עגבניות וחבילת פסטה',
      ['חלב|2|liter', 'מלפפון|3|unit', 'עגבניות|1|kg', 'פסטה|1|pack'],
    ],
    // The same sentence as speech recognition returns it: no commas.
    [
      'שני ליטר חלב שלושה מלפפונים קילו עגבניות וחבילת פסטה',
      ['חלב|2|liter', 'מלפפון|3|unit', 'עגבניות|1|kg', 'פסטה|1|pack'],
    ],
    // Typing: quantities before the names…
    ['3 מלפפונים 2 חלב', ['מלפפון|3|unit', 'חלב|2|unit']],
    // …or after them.
    ['חלב 2 לחם 3', ['חלב|2|unit', 'לחם|3|unit']],
    ['עגבניות קילו, מלפפונים שניים', ['עגבניות|1|kg', 'מלפפון|2|unit']],
    ['חלב שני ליטר', ['חלב|2|liter']],
    ['חזה עוף קילו וחצי', ['חזה עוף|1.5|kg']],
    ['חלב x2', ['חלב|2|unit']],
    // Plene spelling, as speech recognition often writes it, still splits on known products.
    ['עגבנייה מלפפון', ['עגבנייה|1|unit', 'מלפפון|1|unit']],
    // Known products with no separators at all.
    ['חלב לחם ביצים', ['חלב|1|unit', 'לחם|1|unit', 'ביצים|1|unit']],
    // Multi-word products stay whole.
    ['גבינה צהובה ולחם מלא', ['גבינה צהובה|1|unit', 'לחם מלא|1|unit']],
    ['מיץ לימון', ['מיץ לימון|1|unit']],
    ['אוכל לכלב, חול לחתול', ['אוכל לכלב|1|unit', 'חול לחתול|1|unit']],
    [
      'נייר טואלט, סבון כלים, אקונומיקה',
      ['נייר טואלט|1|unit', 'סבון כלים|1|unit', 'אקונומיקה|1|unit'],
    ],
    // Numbers in words: gender, construct forms, teens, compounds.
    ['שתיים חלב', ['חלב|2|unit']],
    ['שתי חסות', ['חסה|2|unit']],
    ['שש פיתות', ['פיתה|6|unit']],
    ['אחת עשרה ביצים', ['ביצים|11|unit']],
    ['שלוש עשרה לחמניות', ['לחמניה|13|unit']],
    ['עשרים ואחד ביצים', ['ביצים|21|unit']],
    ['שלושה מעדנים ושני יוגורטים', ['מעדן|3|unit', 'יוגורט|2|unit']],
    ['ארבעה בקבוקי מים', ['מים|4|unit']],
    // Halves, pairs, hundreds.
    ['קילו וחצי עגבניות', ['עגבניות|1.5|kg']],
    ['חצי קילו גבינה לבנה', ['גבינה לבנה|0.5|kg']],
    ['קילו עגבניות וחצי קילו מלפפונים', ['עגבניות|1|kg', 'מלפפונים|0.5|kg']],
    ['זוג אבוקדו', ['אבוקדו|2|unit']],
    ['מאתיים גרם פסטרמה', ['פסטרמה|200|gram']],
    // Containers become units, unless they are part of the product.
    ['שתי חבילות פסטה ושלוש שקיות במבה', ['פסטה|2|pack', 'במבה|3|pack']],
    ['בקבוק יין אדום', ['יין אדום|1|unit']],
    ['שישיית מים', ['מים|1|pack']],
    ['מגש ביצים', ['ביצים|1|tray']],
    ['שקיות זבל', ['שקיות זבל|1|unit']],
    // Separators: ו, "גם", "ועוד".
    ['חלב גם לחם ועוד שתי חבילות במבה', ['חלב|1|unit', 'לחם|1|unit', 'במבה|2|pack']],
    ['חומוס, טחינה וזיתים', ['חומוס|1|unit', 'טחינה|1|unit', 'זיתים|1|unit']],
    ['במבה וביסלי', ['במבה|1|unit', 'ביסלי|1|unit']],
    ['אבוקדו ולימונים', ['אבוקדו|1|unit', 'לימון|1|unit']],
    ['ושתי עגבניות', ['עגבניות|2|unit']],
    ['פילה סלמון ו2 קילו שרימפס', ['פילה סלמון|1|unit', 'שרימפס|2|kg']],
    ['עוד חלב', ['חלב|1|unit']],
    // Words that begin with ו but are products.
    ['וופל ושוקולד', ['וופל|1|unit', 'שוקולד|1|unit']],
    ['וניל וחלב', ['וניל|1|unit', 'חלב|1|unit']],
    // Plural → singular only where it reads naturally.
    ['שלושה תפוחי אדמה', ['תפוח אדמה|3|unit']],
    ['3 פלפלים אדומים', ['פלפלים אדומים|3|unit']],
    ['קילו קישואים', ['קישואים|1|kg']],
    ['תוסיף לי שני קילו של תפוחים', ['תפוחים|2|kg']],
    // Speech filler and commands are ignored.
    ['צריך לקנות חלב ולחם בבקשה', ['חלב|1|unit', 'לחם|1|unit']],
    ['תביא חלב 3%', ['חלב 3%|1|unit']],
    // Digits: decimals with a point or comma, glued units.
    ['1.5 ליטר קוקה קולה', ['קוקה קולה|1.5|liter']],
    ['1,5 קילו בננות', ['בננות|1.5|kg']],
    ['2ק"ג תפוזים', ['תפוזים|2|kg']],
    ['500גרם גבינה צהובה', ['גבינה צהובה|500|gram']],
    // Mixed scripts, niqqud, hyphens.
    ['קוטג׳ 5% ויוגורט Danone', ['קוטג׳ 5%|1|unit', 'יוגורט Danone|1|unit']],
    ['קוקה-קולה זירו', ['קוקה קולה זירו|1|unit']],
    ['חָלָב, לֶחֶם', ['חלב|1|unit', 'לחם|1|unit']],
    // Unknown products are still added as written.
    ['מברג חשמלי', ['מברג חשמלי|1|unit']],
    // Nothing to add.
    ['', []],
    ['  ,,, . ', []],
    ['שניים', []],
  ])('%s', (text, expected) => {
    expect(summary(text)).toEqual(expected);
  });
});

describe('parseItems: details', () => {
  it('guesses departments from the dictionary', () => {
    const { items } = parseItems('שני ליטר חלב, שלושה מלפפונים, קילו עגבניות וחבילת פסטה');
    expect(items.map((item) => item.department)).toEqual([
      'dairy',
      'produce',
      'produce',
      'dryGoods',
    ]);
  });

  it('says whether the quantity and unit were explicit', () => {
    const [plain, counted, weighed] = parseItems('חלב, 3 מלפפונים, קילו עגבניות').items;
    expect(plain).toMatchObject({ explicitQuantity: false, explicitUnit: false });
    expect(counted).toMatchObject({ explicitQuantity: true, explicitUnit: false });
    expect(weighed).toMatchObject({ explicitQuantity: false, explicitUnit: true });
  });

  it('is fully confident about clear, known items', () => {
    const result = parseItems('שני ליטר חלב וקילו עגבניות');
    expect(result.items.every((item) => item.confidence === 1)).toBe(true);
    expect(result.needsReview).toBe(false);
  });

  it('is less confident about vague amounts and unknown products', () => {
    const [vague] = parseItems('כמה תפוחים').items;
    expect(vague).toMatchObject({ name: 'תפוח', quantity: 1 });
    expect(vague?.confidence).toBeLessThan(0.7);
    expect(parseItems('מברג חשמלי').items[0]?.confidence).toBeLessThan(1);
  });

  it('keeps an unknown word that starts with ו at the start whole', () => {
    expect(summary('ויקס')).toEqual(['ויקס|1|unit']);
  });

  it('flags an unclear ו in the middle and a very long name for review', () => {
    const [, guessed] = parseItems('חלב ויקס').items;
    expect(guessed?.confidence).toBeLessThan(0.8);
    expect(parseItems('משהו מאוד ארוך שאין לי מושג מה הוא').needsReview).toBe(true);
  });

  it('gives a split phrase its quantity by the style of its own segment', () => {
    expect(summary('3 חלב לחם, עגבניות 2')).toEqual(['חלב|3|unit', 'לחם|1|unit', 'עגבניות|2|unit']);
  });

  it('turns a zero quantity into 1 and asks for review', () => {
    const result = parseItems('0 חלב');
    expect(result.items[0]).toMatchObject({ name: 'חלב', quantity: 1, explicitQuantity: false });
    expect(result.needsReview).toBe(true);
  });

  it('gives a stray quantity to the item before it', () => {
    expect(summary('חלב, שניים')).toEqual(['חלב|2|unit']);
  });

  it('is fast enough to run on every keystroke', () => {
    const sentence = 'שני ליטר חלב, שלושה מלפפונים, קילו עגבניות וחבילת פסטה ';
    const started = performance.now();
    for (let i = 0; i < 200; i++) parseItems(sentence);
    expect((performance.now() - started) / 200).toBeLessThan(5);
  });
});
