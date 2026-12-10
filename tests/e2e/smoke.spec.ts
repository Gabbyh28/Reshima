import { expect, test, type Page } from '@playwright/test';

async function addItem(page: Page, name: string, options: { unit?: string; plus?: number } = {}) {
  await page.getByLabel('שם המוצר').fill(name);
  if (options.unit) await page.getByRole('radio', { name: options.unit }).check({ force: true });
  for (let i = 0; i < (options.plus ?? 0); i++) {
    await page.getByRole('button', { name: 'להגדיל כמות', exact: true }).click();
  }
  await page.getByRole('button', { name: 'הוספה' }).click();
  await expect(page.locator('li', { hasText: name }).first()).toBeVisible();
}

let consoleErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText('הפתק ריק\u00A0— מה צריך?')).toBeVisible();
});

test.afterEach(() => {
  expect(consoleErrors).toEqual([]);
});

test('writes, crosses out and marks missing items, and keeps them after a reload', async ({
  page,
}, testInfo) => {
  await addItem(page, 'עגבניות', { unit: 'ק"ג', plus: 1 });
  await addItem(page, 'מלפפון', { plus: 2 });
  await addItem(page, 'חלב 3%', { unit: 'ליטר', plus: 1 });
  await addItem(page, 'אבוקדו');
  await addItem(page, 'יוגורט Danone');
  await addItem(page, 'נייר טואלט');
  await addItem(page, 'קוקה קולה Zero');

  // Grouped by department in supermarket order.
  const headings = page.getByRole('heading', { level: 2 });
  await expect(headings).toHaveText(['ירקות ופירות', 'מוצרי חלב', 'משקאות', 'ניקיון']);

  // Tap → bought.
  const cucumbers = page.locator('li', { hasText: 'מלפפון' });
  await cucumbers.getByRole('button', { name: /^מלפפון/ }).click();
  await expect(cucumbers).toHaveAttribute('data-status', 'bought');
  await page
    .locator('li', { hasText: 'יוגורט' })
    .getByRole('button', { name: /^יוגורט/ })
    .click();

  const swipe = async (name: string, dx: number) => {
    const row = page.locator('li', { hasText: name });
    await row.scrollIntoViewIfNeeded();
    const box = await row.boundingBox();
    if (!box) throw new Error('no box');
    const x = box.x + box.width * 0.5;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 5 });
    await page.mouse.move(x + dx, y, { steps: 5 });
    await page.mouse.up();
  };

  // Swipe right → missing.
  const avocado = page.locator('li', { hasText: 'אבוקדו' });
  await swipe('אבוקדו', 110);
  await expect(avocado).toHaveAttribute('data-status', 'missing');

  // Swipe left → deleted, with undo.
  await swipe('נייר טואלט', -110);
  await expect(page.locator('li', { hasText: 'נייר טואלט' })).toHaveCount(0);
  await page.getByRole('button', { name: 'ביטול' }).click();
  await expect(page.locator('li', { hasText: 'נייר טואלט' })).toHaveCount(1);

  // Bought items sink to the bottom of their department once the pen stroke is done.
  const produceRows = page.getByRole('region', { name: 'ירקות ופירות' }).locator('li');
  await expect(produceRows.last()).toContainText('מלפפון');

  await page.waitForTimeout(800);
  await page.screenshot({ path: testInfo.outputPath('note.png'), fullPage: true });

  await page.reload();
  await expect(page.locator('li', { hasText: 'אבוקדו' })).toHaveAttribute('data-status', 'missing');
  await expect(page.locator('li', { hasText: 'מלפפון' })).toHaveAttribute('data-status', 'bought');
});

test('a fractional quantity reads "1½", not "½1", inside right-to-left text', async ({ page }) => {
  await addItem(page, 'עגבניות', { unit: 'ק"ג', plus: 1 });
  const number = page.locator('li bdi[dir="ltr"]', { hasText: '1½' });
  await expect(number).toBeVisible();
  const [oneX, halfX] = await number.evaluate((el) => {
    const text = el.firstChild as Text;
    const range = document.createRange();
    const xAt = (i: number) => {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      return range.getBoundingClientRect().x;
    };
    return [xAt(0), xAt(1)];
  });
  expect(oneX).toBeLessThan(halfX);
});

test('ships a PWA manifest in Hebrew, right-to-left', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as { lang: string; dir: string; short_name: string };
  expect(manifest).toMatchObject({ lang: 'he', dir: 'rtl', short_name: 'רשימה' });
});

test('the handwriting font is loaded', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('24px "Gveret Levin"', 'חלב'))).toBe(true);
});

test('a quantity keeps the space between number and unit', async ({ page }) => {
  await addItem(page, 'חלב', { unit: 'ליטר', plus: 1 });
  const quantity = page.locator('li', { hasText: 'חלב' }).getByRole('button', { name: /^2 ליטר/ });
  const gap = await quantity.evaluate((button) => {
    const number = button.querySelector('bdi');
    const unitNode = number?.nextSibling;
    if (!number || !(unitNode instanceof Text)) return -1;
    // The text node is " ליטר": measure the word without its leading space.
    const range = document.createRange();
    range.setStart(unitNode, 1);
    range.setEnd(unitNode, unitNode.length);
    // RTL: the number sits to the right of the unit, with a visible space between them.
    return number.getBoundingClientRect().left - range.getBoundingClientRect().right;
  });
  expect(gap).toBeGreaterThan(2);
});

test('a typed sentence becomes separate rows after confirmation', async ({ page }, testInfo) => {
  await page.getByLabel('שם המוצר').fill('שני ליטר חלב, שלושה מלפפונים, קילו עגבניות וחבילת פסטה');
  await expect(page.getByText('יתווספו 4:')).toBeVisible();
  await page.getByRole('button', { name: 'הוספה' }).click();

  const dialog = page.getByRole('dialog', { name: 'מה הבנתי' });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('confirm.png') });
  await dialog.getByRole('button', { name: 'הוסף הכול (4)' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.locator('li', { hasText: 'חלב' })).toContainText('2 ליטר');
  await expect(page.locator('li', { hasText: 'מלפפון' })).toContainText("3 יח'");
  await expect(page.locator('li', { hasText: 'עגבניות' })).toContainText('1 ק"ג');
  await expect(page.locator('li', { hasText: 'פסטה' })).toContainText('1 חבילה');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'ירקות ופירות',
    'מוצרי חלב',
    'יבשים',
  ]);
});
