import { expect, test } from '@playwright/test';

test('the note renders right-to-left with the demo list and no console errors', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1, name: 'פתק' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'ירקות ופירות' })).toBeVisible();

  await page.evaluate(() => document.fonts.ready);
  const handFontLoaded = await page.evaluate(() =>
    document.fonts.check('24px "Gveret Levin"', 'חלב'),
  );
  expect(handFontLoaded).toBe(true);

  await page.screenshot({ path: testInfo.outputPath('note.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('ships a PWA manifest in Hebrew, right-to-left', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as { lang: string; dir: string; short_name: string };
  expect(manifest).toMatchObject({ lang: 'he', dir: 'rtl', short_name: 'פתק' });
});

test('a fractional quantity reads "1½", not "½1", inside right-to-left text', async ({ page }) => {
  await page.goto('/');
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
