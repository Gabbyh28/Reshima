import { expect, test, type Page } from '@playwright/test';

const DAY = 24 * 60 * 60 * 1000;

/** Writes product memory straight into the app's IndexedDB, as months of use would have. */
async function seedMemory(page: Page, memories: Record<string, unknown>[]) {
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('petek');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('productMemory', 'readwrite');
      for (const row of rows) tx.objectStore('productMemory').put(row);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, memories);
  await page.reload();
}

const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

test('staples, suggestions, autocomplete, finishing a trip and the archive', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'screens are checked on the phone');
  await page.goto('/');
  await expect(page.getByText('הפתק ריק — מה צריך?')).toBeVisible();

  const now = Date.now();
  const memory = (key: string, fields: Record<string, unknown> = {}) => ({
    key,
    displayName: key,
    timesAdded: 5,
    lastAddedAt: now - 3 * DAY,
    ...fields,
  });
  await seedMemory(page, [
    memory('חלב', { isStaple: true, unit: 'liter', stapleQuantity: 2, department: 'dairy' }),
    memory('לחם', { isStaple: true, department: 'bakery' }),
    memory('ביצים', { isStaple: true, unit: 'pack', department: 'dairy' }),
    memory('עגבניות', { isStaple: true, unit: 'kg', stapleQuantity: 1, department: 'produce' }),
    memory('קפה', {
      department: 'dryGoods',
      unit: 'pack',
      purchases: [50, 36, 22].map((d) => now - d * DAY),
    }),
    memory('חלבה', { timesAdded: 1, department: 'snacks' }),
    memory('חלה', { timesAdded: 3, department: 'bakery' }),
  ]);

  // The empty note offers the staples, and a suggestion slip is stuck on top.
  const slip = page.getByRole('complementary', { name: 'הצעה' });
  await expect(slip).toContainText('קפה');
  await page.getByRole('button', { name: /להוסיף את הקבועים \(4\)/ }).click();
  const staples = page.getByRole('dialog', { name: 'הקבועים' });
  await expect(staples.getByRole('checkbox')).toHaveCount(4);
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('staples.png') });
  await staples.getByRole('button', { name: 'להוסיף 4 מוצרים' }).click();
  await expect(page.locator('li', { hasText: 'עגבניות' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^חלב\s*, קבוע/ })).toBeVisible();

  // Autocomplete while typing.
  await page.getByLabel('שם המוצר').fill('חל');
  await expect(page.getByRole('list', { name: 'השלמות' })).toBeVisible();
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('autocomplete.png') });
  await page.getByRole('button', { name: 'להוסיף חלה' }).click();
  await expect(page.getByRole('button', { name: /^חלה/ })).toBeVisible();

  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('suggestion.png') });
  await slip.getByRole('button', { name: 'כן' }).click();
  await expect(page.getByRole('button', { name: /^קפה/ })).toBeVisible();

  // Shop: cross out three, one is missing; then finish.
  for (const name of ['חלב', 'לחם', 'חלה']) {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  }
  await page.getByRole('button', { name: /^ביצים/ }).click({ delay: 700 });
  await expect(page.locator('li[data-status="bought"]')).toHaveCount(3);

  await page.getByRole('button', { name: 'תפריט' }).click();
  await page.getByRole('button', { name: 'סיום קנייה' }).click();
  const finish = page.getByRole('dialog', { name: 'סיום קנייה' });
  await expect(finish).toContainText('נקנו 3 מוצרים, ומוצר אחד היה חסר.');
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('finish.png') });
  await finish.getByRole('button', { name: 'לתלוש את הדף ולשמור בארכיון' }).click();
  await expect(page.getByText('הפתק נשמר בארכיון')).toBeVisible();
  await expect(page.locator('li[data-status="bought"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'תפריט' }).click();
  await page.getByRole('button', { name: 'ארכיון' }).click();
  const archive = page.getByRole('dialog', { name: 'ארכיון' });
  await archive.getByRole('button', { name: /^רשימה ראשית/ }).click();
  await archive.getByRole('checkbox', { name: /לחם/ }).check();
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('archive.png') });
  await archive.getByRole('button', { name: 'להעתיק מוצר אחד לפתק' }).click();
  await expect(page.getByRole('button', { name: /^לחם/ })).toBeVisible();

  await page.waitForTimeout(400);
  await page.screenshot({ path: testInfo.outputPath('note.png') });
});
