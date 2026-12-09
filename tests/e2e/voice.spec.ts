import { expect, test } from '@playwright/test';

/**
 * A scriptable SpeechRecognition for the browser: tests call `window.__speech.say(...)` and
 * `window.__speech.end()`. Real recognition needs a microphone and Google's servers.
 */
function installFakeSpeech() {
  interface Result {
    text: string;
    isFinal: boolean;
  }
  class FakeSpeechRecognition {
    lang = '';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onresult: ((event: { results: unknown }) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    results: Result[] = [];
    start() {
      Object.assign(window, { __speech: this });
    }
    stop() {
      setTimeout(() => this.end(), 50);
    }
    abort() {
      this.end();
    }
    say(text: string, isFinal = true) {
      if (this.results.at(-1)?.isFinal === false) this.results.pop();
      this.results.push({ text, isFinal });
      const list = this.results.map((r) =>
        Object.assign([{ transcript: r.text, confidence: 0.9 }], { isFinal: r.isFinal }),
      );
      this.onresult?.({ results: list });
    }
    fail(error: string) {
      this.onerror?.({ error });
    }
    end() {
      this.onend?.();
    }
  }
  Object.assign(window, {
    SpeechRecognition: FakeSpeechRecognition,
    webkitSpeechRecognition: FakeSpeechRecognition,
  });
}

interface SpeechHandle {
  say: (text: string, isFinal?: boolean) => void;
  fail: (error: string) => void;
  end: () => void;
}
declare global {
  interface Window {
    __speech?: SpeechHandle;
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(installFakeSpeech);
  await page.goto('/');
  await expect(page.getByText('הפתק ריק — מה צריך?')).toBeVisible();
});

test('a spoken sentence is confirmed and then written on the note', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'הוספה בקול' }).click();
  const sheet = page.getByRole('dialog', { name: 'הוספה בקול' });
  await expect(sheet.getByText('מקשיבים…')).toBeVisible();

  await page.evaluate(() => window.__speech?.say('שני ליטר חלב שלושה מלפפונים', true));
  await page.evaluate(() => window.__speech?.say('קילו עגבניות וחבילת פסטה', false));
  await expect(sheet).toContainText('קילו עגבניות וחבילת פסטה');
  await page.screenshot({ path: testInfo.outputPath('listening.png') });

  await page.evaluate(() => window.__speech?.say('קילו עגבניות וחבילת פסטה', true));
  await sheet.getByRole('button', { name: 'סיימתי' }).click();

  const confirm = page.getByRole('dialog', { name: 'מה הבנתי' });
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText('שמעתי:');
  await expect(confirm.getByLabel('שם המוצר בשורה 4')).toHaveValue('פסטה');
  await page.screenshot({ path: testInfo.outputPath('voice-confirm.png') });

  await confirm.getByRole('button', { name: 'הוסף הכול (4)' }).click();
  await expect(confirm).toBeHidden();
  await expect(page.locator('li', { hasText: 'חלב' })).toContainText('2 ליטר');
  await expect(page.locator('li', { hasText: 'מלפפון' })).toContainText("3 יח'");
});

test('a blocked microphone is explained', async ({ page }) => {
  await page.getByRole('button', { name: 'הוספה בקול' }).click();
  await page.evaluate(() => {
    window.__speech?.fail('not-allowed');
    window.__speech?.end();
  });
  await expect(page.getByRole('alert')).toContainText('אין הרשאה למיקרופון');
  await page.getByRole('button', { name: 'סגירה' }).click();
  await expect(page.getByRole('dialog', { name: 'הוספה בקול' })).toBeHidden();
});
