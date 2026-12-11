import { expect, test, type Browser, type Page } from '@playwright/test';

/** Reads the newest magic-link email for `email` from Mailpit (the local stack's inbox). */
async function magicLink(email: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const search = await fetch(
      `http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const first = messages[0];
    if (first) {
      const message = await fetch(`http://127.0.0.1:54324/api/v1/message/${first.ID}`);
      const { Text, HTML } = (await message.json()) as { Text: string; HTML: string };
      const link = /https?:\/\/[^\s"<>]+verify[^\s"<>]+/.exec(`${Text} ${HTML}`)?.[0];
      if (link) return link.replaceAll('&amp;', '&');
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`no email for ${email}`);
}

async function phone(browser: Browser, path = '/'): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(path);
  return page;
}

async function signIn(
  page: Page,
  name: string,
  ink: string,
  shoot?: (name: string) => Promise<void>,
) {
  const email = `${name.length}-${crypto.randomUUID().slice(0, 8)}@example.test`;
  await page.getByLabel('כתובת מייל').fill(email);
  await shoot?.('signin');
  await page.getByRole('button', { name: 'שלחו לי קישור כניסה' }).click();
  await expect(page.getByText(/שלחנו קישור/)).toBeVisible();
  await page.goto(await magicLink(email));

  await page.getByLabel('איך קוראים לך?').fill(name);
  await page.getByText(ink, { exact: true }).click();
  await shoot?.('profile');
  await page.getByRole('button', { name: 'המשך' }).click();
}

const row = (page: Page, name: string) => page.locator('li', { hasText: name }).first();

test('a family shares one note: invite, live updates, offline changes and concurrent edits', async ({
  browser,
}, testInfo) => {
  // Mom opens a household and invites dad.
  const mom = await phone(browser);
  const shoot = async (name: string) => {
    await mom.screenshot({ path: testInfo.outputPath(`${name}.png`) });
  };
  await signIn(mom, 'אמא', 'סגול', shoot);
  await expect(mom.getByRole('button', { name: 'לפתוח בית חדש' })).toBeVisible();
  await shoot('household');
  await mom.getByRole('button', { name: 'לפתוח בית חדש' }).click();
  await expect(mom.getByText('הפתק ריק — מה צריך?')).toBeVisible();

  await mom.getByRole('button', { name: /המשפחה/ }).click();
  const momFamily = mom.getByRole('dialog', { name: 'המשפחה בפתק' });
  await momFamily.getByRole('button', { name: 'לשלוח הזמנה' }).click();
  const code = (await momFamily.locator('bdi').first().textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  await shoot('family');
  await momFamily.press('Escape');

  // Dad opens the invite link, signs in, and the code is already filled in.
  const dad = await phone(browser, `/join/${code}`);
  await signIn(dad, 'אבא', 'ירוק');
  await expect(dad.getByLabel('קוד הצטרפות')).toHaveValue(code);
  await dad.getByRole('button', { name: 'להצטרף' }).click();
  await expect(dad.getByRole('button', { name: /המשפחה/ })).toContainText('אמא');

  // Mom writes; dad sees it live, in mom's purple ink.
  await mom.getByLabel('שם המוצר').fill('2 חלב');
  await mom.getByRole('button', { name: 'הוספה' }).click();
  await expect(row(dad, 'חלב')).toBeVisible();
  await expect(row(dad, 'חלב')).toContainText("2 יח'");
  expect(
    await row(dad, 'חלב').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--ink')),
  ).toBe('var(--ink-purple)');

  // Dad loses the network, crosses milk out and adds bread. Nothing is lost.
  await dad.context().setOffline(true);
  await row(dad, 'חלב').getByRole('button', { name: /^חלב/ }).click();
  await dad.getByLabel('שם המוצר').fill('לחם');
  await dad.getByRole('button', { name: 'הוספה' }).click();
  await expect(dad.getByText(/אין רשת/)).toBeVisible();
  await expect(row(mom, 'לחם')).toHaveCount(0);
  // The calm chip explains: everything is kept on the phone and goes out later.
  await dad.getByRole('button', { name: /אין רשת/ }).click();
  const offline = dad.getByRole('dialog', { name: 'אין רשת כרגע, וזה בסדר' });
  await expect(offline).toContainText(/מחכ(ים|ה) לשליחה/);
  await dad.screenshot({ path: testInfo.outputPath('dad-offline.png') });
  await offline.getByRole('button', { name: 'הבנתי' }).click();

  await dad.context().setOffline(false);
  await dad.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(row(mom, 'לחם')).toBeVisible({ timeout: 20_000 });
  await expect(row(mom, 'חלב')).toHaveAttribute('data-status', 'bought');
  await expect(dad.getByText(/הרשת חזרה ✓/)).toBeVisible();

  // Both add one more bread at the same moment: both taps count.
  await dad.locator('li', { hasText: 'לחם' }).first().waitFor();
  await Promise.all([
    mom.getByRole('button', { name: 'להגדיל כמות של לחם' }).click(),
    dad.getByRole('button', { name: 'להגדיל כמות של לחם' }).click(),
  ]);
  await expect(row(mom, 'לחם')).toContainText("3 יח'");
  await expect(row(dad, 'לחם')).toContainText("3 יח'");

  await mom.screenshot({ path: testInfo.outputPath('mom.png') });
  await dad.screenshot({ path: testInfo.outputPath('dad.png') });
});
