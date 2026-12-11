import { expect, test, type Page } from '@playwright/test';

/**
 * A sweep over every screen and sheet on a phone, in each theme and at the largest text size:
 * nothing may stick out sideways, every control must be big enough for a finger, and the console
 * must stay clean. Screenshots go to the test output for a human look.
 */

const MIN_TAP = 44;

interface Finding {
  where: string;
  problem: string;
}

async function audit(page: Page, where: string, findings: Finding[]) {
  const result = await page.evaluate((minTap) => {
    const problems: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      problems.push(`page scrolls sideways (${doc.scrollWidth} > ${doc.clientWidth})`);
    }
    const dialog = document.querySelector('dialog[open]');
    const scope: ParentNode = dialog ?? document;
    const controls = scope.querySelectorAll<HTMLElement>(
      'button, a[href], input:not([type=hidden]), select, textarea, [role=button]',
    );
    for (const el of controls) {
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      let target: HTMLElement = el;
      // A hidden radio/checkbox is tapped through its label.
      if (el instanceof HTMLInputElement && (el.type === 'radio' || el.type === 'checkbox')) {
        target = el.closest('label') ?? el;
      }
      const box = target.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.bottom < 0 || box.top > innerHeight) continue;
      if (box.height < minTap - 0.5 || box.width < minTap - 0.5) {
        const name =
          target.getAttribute('aria-label') ??
          target.textContent?.trim().slice(0, 30) ??
          target.tagName;
        problems.push(`small target "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`);
      }
      // Inside a sideways-scrolling strip (the list tabs), off screen just means "scroll".
      const inScroller = (() => {
        for (let p = target.parentElement; p; p = p.parentElement) {
          const o = getComputedStyle(p).overflowX;
          if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth) return true;
        }
        return false;
      })();
      if (!inScroller && (box.right > innerWidth + 1 || box.left < -1)) {
        problems.push(`control off screen "${target.textContent?.trim().slice(0, 30)}"`);
      }
    }
    return problems;
  }, MIN_TAP);
  for (const problem of result) findings.push({ where, problem });
}

const settled = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));

async function write(page: Page, lines: string[]) {
  const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
  const input = page.getByLabel('שם המוצר', { exact: true });
  for (const line of lines) {
    await input.fill(line);
    await page.getByRole('button', { name: 'הוספה', exact: true }).first().click();
    // Either written at once, or the confirmation sheet opens (it may take a moment).
    await expect
      .poll(async () => (await input.inputValue()) === '' || (await confirm.isVisible()))
      .toBe(true);
    if (await confirm.isVisible()) await confirm.getByRole('button', { name: /^הוס/ }).click();
    await expect(input).toHaveValue('');
  }
}

async function setLooks(page: Page, theme: string, size: string) {
  await page.evaluate(
    async ([themeName, sizeName]) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('petek');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('settings', 'readwrite');
        tx.objectStore('settings').put({ key: 'theme', value: themeName });
        tx.objectStore('settings').put({ key: 'textSize', value: sizeName });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    [theme, size],
  );
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

for (const [theme, size] of [
  ['classic', 'normal'],
  ['classic', 'xlarge'],
  ['kraft', 'large'],
  ['chalk', 'normal'],
  ['sticky', 'xlarge'],
  ['grid', 'normal'],
  ['shelf', 'normal'],
  ['receipt', 'large'],
  ['calm', 'xlarge'],
  ['shuk', 'large'],
  ['window', 'normal'],
  ['window', 'xlarge'],
] as const) {
  test(`every screen in ${theme} at ${size} text`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'audited on the phone');
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));
    const findings: Finding[] = [];
    const shot = async (name: string) => {
      await settled(page);
      await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
    };

    await page.goto('/');
    await expect(page.getByText('הפתק ריק — מה צריך?')).toBeVisible();
    await setLooks(page, theme, size);
    await audit(page, 'empty note', findings);
    await shot('01-empty');

    await write(page, [
      '2 קילו עגבניות שרי מתוקות מהשוק של יום שישי',
      '3 מלפפונים',
      'חצי קילו גבינה צהובה עמק פרוסה דק',
      '2 ליטר חלב',
      'קוטג׳',
      'לחם',
      'אורז',
      'נייר טואלט',
      'יוגורט Danone',
    ]);
    await page.getByRole('button', { name: /^לחם/ }).click();
    await page.getByRole('button', { name: /^אורז/ }).click({ delay: 700 });
    await page.waitForTimeout(800);
    await audit(page, 'list', findings);
    await shot('02-list');
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(300);
    await shot('03-list-bottom');
    await page.mouse.wheel(0, -4000);

    // Composer with a parse preview and autocomplete.
    await page.getByLabel('שם המוצר', { exact: true }).fill('2 חל');
    await audit(page, 'composer', findings);
    await shot('04-composer');
    await page.getByLabel('שם המוצר', { exact: true }).fill('שלוש עגבניות וחלב ושני לחם');
    await page.getByRole('button', { name: 'הוספה', exact: true }).first().click();
    await expect(page.getByRole('dialog', { name: 'מה הבנתי' })).toBeVisible();
    await audit(page, 'confirm sheet', findings);
    await shot('05-confirm');
    await page.keyboard.press('Escape');
    await page.getByLabel('שם המוצר', { exact: true }).fill('');

    // Edit sheet.
    await page.getByRole('button', { name: /לערוך כמות ופרטים של חלב/ }).click();
    await expect(page.getByRole('dialog', { name: 'עריכת פריט' })).toBeVisible();
    await audit(page, 'edit sheet', findings);
    await shot('06-edit');
    await page.keyboard.press('Escape');

    const sheets = [
      ['תפריט', null],
      ['הקבועים', 'הקבועים'],
      ['ארכיון', 'ארכיון'],
      ['סיכום השנה ✨', 'סיכום השנה'],
      ['שליחת הרשימה בוואטסאפ', 'שליחת הרשימה'],
      ['הדפסה', 'הדפסת רשימה'],
      ['סידור המחלקות', 'סידור המחלקות'],
      ['הגדרות ועיצוב', 'הגדרות ועיצוב'],
      ['סיום קנייה', 'סיום קנייה'],
    ] as const;
    for (const [entry, title] of sheets) {
      await page.getByRole('button', { name: 'תפריט' }).click();
      await expect(page.getByRole('dialog', { name: 'תפריט' })).toBeVisible();
      if (title) {
        await page
          .getByRole('dialog', { name: 'תפריט' })
          .getByRole('button', { name: entry })
          .click();
        await expect(page.getByRole('dialog', { name: title })).toBeVisible();
      }
      await audit(page, `sheet: ${entry}`, findings);
      await shot(`07-sheet-${entry}`);
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    }

    // New list sheet and shopping mode.
    await page.getByRole('button', { name: 'רשימה חדשה' }).click();
    await audit(page, 'new list sheet', findings);
    await shot('08-new-list');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'אני בסופר 🛒' }).click();
    await page.getByRole('button', { name: /^מלפפון/ }).click();
    await page.waitForTimeout(800);
    await audit(page, 'shopping mode', findings);
    await shot('09-shopping');

    await testInfo.attach('findings.json', {
      body: JSON.stringify(findings, null, 2),
      contentType: 'application/json',
    });
    const { writeFile } = await import('node:fs/promises');
    await writeFile(testInfo.outputPath('findings.json'), JSON.stringify(findings, null, 2));
    expect(errors, 'console errors').toEqual([]);
    expect(findings).toEqual([]);
  });
}
