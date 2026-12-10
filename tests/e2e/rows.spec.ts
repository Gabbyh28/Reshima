import { expect, test } from '@playwright/test';

/** Long names wrap onto the next ruled line; every row stays a whole number of lines tall. */
test('long names wrap onto a second ruled line', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'checked on the phone');
  await page.goto('/');
  const input = page.getByLabel('שם המוצר', { exact: true });
  for (const name of ['חלב', 'גבינה צהובה עמק פרוסה דק במיוחד', 'לחם']) {
    await input.fill(name);
    await page.getByRole('button', { name: 'הוספה', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
    await expect
      .poll(async () => (await input.inputValue()) === '' || (await confirm.isVisible()))
      .toBe(true);
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: /^הוס/ }).click();
    await expect(input).toHaveValue('');
  }
  await page.waitForTimeout(2000);
  // offsetHeight, not the bounding box: the sheet is tilted half a degree, which makes every
  // box look a little taller than it is.
  const heights = await page.locator('li[data-status]').evaluateAll((rows) => {
    const line = parseFloat(getComputedStyle(document.documentElement).fontSize) * 3;
    return rows.map((row) => (row as HTMLElement).offsetHeight / line);
  });
  await page.screenshot({ path: testInfo.outputPath('rows.png') });
  expect(heights.map((h) => Math.round(h * 100) / 100)).toEqual([1, 2, 1]);
});
