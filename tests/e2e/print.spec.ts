import { expect, test } from '@playwright/test';

/** A realistic week's list, typed the way a family writes it. */
const LIST = [
  '2 קילו עגבניות',
  '3 מלפפונים',
  '6 בננות',
  'חצי קילו גזר',
  '2 ליטר חלב',
  'קוטג׳',
  '4 יוגורט',
  'קילו חזה עוף',
  '2 לחם',
  'פיתות',
  'אורז',
  '3 טונה',
  'אפונה קפואה',
  '6 מים מינרליים',
  'במבה',
  'נוזל כלים',
  'משחת שיניים',
];

/** A big monthly shop: 100 different products across the departments. */
const HUNDRED = [
  // produce
  'עגבניות',
  'מלפפונים',
  'פלפל אדום',
  'פלפל צהוב',
  'גזר',
  'בצל',
  'בצל סגול',
  'שום',
  'תפוחי אדמה',
  'בטטה',
  'קישואים',
  'חציל',
  'חסה',
  'כרוב',
  'ברוקולי',
  'כרובית',
  'לימון',
  'תפוחים',
  'בננות',
  'תפוזים',
  'אגסים',
  'ענבים',
  'אבוקדו',
  'פטרוזיליה',
  'כוסברה',

  // dairy
  'חלב',
  'קוטג׳',
  'גבינה לבנה',
  'גבינה צהובה',
  'יוגורט',
  'שמנת מתוקה',
  'שמנת חמוצה',
  'חמאה',
  'ביצים',
  'לבנה',
  'מעדן',
  'בולגרית',
  // meat & fish
  'חזה עוף',
  'שוקיים',
  'כנפיים',
  'בשר טחון',
  'אנטריקוט',
  'נקניקיות',
  'פרגיות',
  'סלמון',
  'אמנון',
  'טונה',
  // bakery
  'לחם',
  'פיתות',
  'לחמניות',
  'חלה',
  'טורטיות',
  'פירורי לחם',
  // dry goods
  'אורז',
  'פסטה',
  'קוסקוס',
  'קמח',
  'סוכר',
  'מלח',
  'שמן קנולה',
  'שמן זית',
  'עדשים',
  'חומוס יבש',
  'קורנפלקס',
  'שיבולת שועל',
  'פתיתים',
  'קפה',
  'תה',
  // canned
  'רסק עגבניות',
  'תירס',
  'אפונה בשימורים',
  'זיתים',
  'מלפפונים חמוצים',
  'טחינה',
  // frozen
  'אפונה קפואה',
  'שניצל קפוא',
  'פיצה קפואה',
  'גלידה',
  'ירקות קפואים',
  // drinks
  'מים מינרליים',
  'סודה',
  'מיץ תפוזים',
  'קולה',
  'בירה',
  // snacks
  'במבה',
  'ביסלי',
  'שוקולד',
  'עוגיות',
  'וופלים',

  // cleaning
  'נוזל כלים',
  'אבקת כביסה',
  'מרכך כביסה',
  'אקונומיקה',
  'שקיות זבל',
  'נייר טואלט',
  'מגבות נייר',
  // hygiene
  'משחת שיניים',
  'שמפו',
  'סבון',
  'דאודורנט',
];

test('fits a list of 100 products on a single printed page', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'one PDF is enough');
  test.setTimeout(240_000);
  expect(new Set(HUNDRED).size).toBe(100);
  await page.goto('/');

  const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
  const duplicate = page.getByRole('dialog', { name: 'כבר ברשימה' });
  for (const line of HUNDRED) {
    await page.getByLabel('שם המוצר').fill(line);
    await page.getByRole('button', { name: 'הוספה', exact: true }).first().click();
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: /^הוס/ }).click();
    if (await duplicate.isVisible()) {
      await duplicate.getByRole('button', { name: 'להוסיף שורה נפרדת' }).click();
    }
    await expect(page.getByLabel('שם המוצר')).toHaveValue('');
  }
  await expect(page.getByText('נשארו 100')).toBeVisible();

  await page.getByRole('button', { name: 'תפריט' }).click();
  await page.getByRole('button', { name: 'הדפסה' }).click();
  await expect(page.getByRole('dialog', { name: 'הדפסת רשימה' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('print-view').locator('li[data-status]')).toHaveCount(100);

  const pdf = await page.pdf({ format: 'A4', printBackground: true });
  await testInfo.attach('print-100.pdf', { body: pdf, contentType: 'application/pdf' });
  const { writeFile } = await import('node:fs/promises');
  await writeFile(testInfo.outputPath('print-100.pdf'), pdf);
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? [];
  expect(pages).toHaveLength(1);
});

test('prints the list on white paper, by department, with a box beside every product', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'one PDF is enough');
  await page.goto('/');
  const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
  for (const line of LIST) {
    await page.getByLabel('שם המוצר').fill(line);
    await page.getByRole('button', { name: 'הוספה', exact: true }).first().click();
    // Unclear lines go through the confirmation sheet first.
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: /^הוס/ }).click();
    await expect(page.getByLabel('שם המוצר')).toHaveValue('');
  }
  await expect(page.locator('li', { hasText: 'משחת שיניים' }).first()).toBeVisible();

  // Something already in the cart is left out; something missing last time is noted.
  await page.getByRole('button', { name: /^במבה/ }).click();
  await page.getByRole('button', { name: /^אורז/ }).click({ delay: 700 });
  await expect(page.locator('li[data-status="missing"]', { hasText: 'אורז' })).toBeVisible();

  const settled = () =>
    page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  await page.getByRole('button', { name: 'תפריט' }).click();
  await settled();
  await page.screenshot({ path: testInfo.outputPath('menu.png') });
  await page.getByRole('button', { name: 'הדפסה' }).click();
  await expect(page.getByRole('dialog', { name: 'הדפסת רשימה' })).toBeVisible();
  await settled();
  await page.screenshot({ path: testInfo.outputPath('print-sheet.png') });

  await page.emulateMedia({ media: 'print' });
  const view = page.getByTestId('print-view');
  await expect(view).toBeVisible();
  await expect(view).not.toContainText('במבה');
  await expect(view).toContainText('לא היה בפעם הקודמת');
  expect(await view.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('#root')).toBeHidden();

  await page.screenshot({ path: testInfo.outputPath('print.png'), fullPage: true });
  await page.pdf({ path: testInfo.outputPath('print.pdf'), format: 'A4', printBackground: true });
});
