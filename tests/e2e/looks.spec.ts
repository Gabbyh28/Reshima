import { expect, test, type Page } from '@playwright/test';

const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

async function write(page: Page, lines: string[]) {
  const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
  for (const line of lines) {
    await page.getByLabel('שם המוצר').fill(line);
    await page.getByRole('button', { name: 'הוספה', exact: true }).first().click();
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: /^הוס/ }).click();
    await expect(page.getByLabel('שם המוצר')).toHaveValue('');
  }
}

test.beforeEach(async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'looks are checked on the phone');
  await page.goto('/');
  await expect(page.getByText('הפתק ריק — מה צריך?')).toBeVisible();
  await write(page, ['2 קילו עגבניות', '3 מלפפונים', '2 ליטר חלב', 'קוטג׳', 'לחם', 'אורז', 'במבה']);
  await page.getByRole('button', { name: /^לחם/ }).click();
  await page.getByRole('button', { name: /^אורז/ }).click({ delay: 700 });
  await expect(page.locator('li[data-status="missing"]')).toHaveCount(1);
});

test('five looks for the note, each one readable', async ({ page }, testInfo) => {
  const themes = [
    ['classic', 'פתק קלאסי'],
    ['grid', 'מחברת משבצות'],
    ['sticky', 'פתק צהוב'],
    ['kraft', 'קרפט לילה'],
    ['chalk', 'לוח גיר'],
    ['shelf', 'מדף בסופר'],
    ['receipt', 'קבלה'],
    ['calm', 'שקט ונוח'],
    ['shuk', 'שוק בערב'],
    ['window', 'חלון לים'],
  ] as const;

  await page.getByRole('button', { name: 'תפריט' }).click();
  await page.getByRole('button', { name: 'הגדרות ועיצוב' }).click();
  const sheet = page.getByRole('dialog', { name: 'הגדרות ועיצוב' });
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('settings.png') });

  for (const [id, name] of themes) {
    await sheet.getByText(name, { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', id);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.waitForTimeout(500);
    await page.screenshot({ path: testInfo.outputPath(`theme-${id}.png`) });
    await page.getByRole('button', { name: 'תפריט' }).click();
    await page.getByRole('button', { name: 'הגדרות ועיצוב' }).click();
  }
});

test('at the store: screen on, bought items fold, then the sheet is torn off', async ({
  page,
}, testInfo) => {
  await page.getByRole('button', { name: 'אני בסופר 🛒' }).click();
  await expect(page.getByText('המסך נשאר דולק')).toBeVisible();
  for (const name of ['חלב', 'מלפפון']) {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  }
  await expect(page.getByRole('button', { name: /כבר נקנו/ })).toHaveCount(3);
  await page.waitForTimeout(600);
  await page.screenshot({ path: testInfo.outputPath('shopping.png') });

  await page.getByRole('button', { name: 'סיימתי' }).click();
  const summary = page.getByRole('dialog', { name: 'סיום קנייה' });
  await expect(summary).toContainText('נקנו 3 מוצרים, ומוצר אחד היה חסר.');
  await settled(page);
  await page.screenshot({ path: testInfo.outputPath('summary.png') });

  await summary.getByRole('button', { name: 'לתלוש את הדף ולשמור בארכיון' }).click();
  await expect(page.locator('article[data-tearing="true"]')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({ path: testInfo.outputPath('tearing.png') });
  // The real animation ends and archives the trip (not the safety timer: that is later).
  await expect(page.getByText('הפתק נשמר בארכיון')).toBeVisible({ timeout: 1500 });
  await expect(page.locator('article[data-tearing="false"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'אני בסופר 🛒' })).toBeVisible();
  await expect(page.locator('li[data-status="bought"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^אורז/ })).toBeVisible();
});
