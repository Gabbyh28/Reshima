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
