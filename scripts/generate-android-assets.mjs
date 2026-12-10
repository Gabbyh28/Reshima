// Renders public/icon.svg into the Android launcher icons and splash screens.
// Usage: node scripts/generate-android-assets.mjs   (after `cap add android`)
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const res = `${root}android/app/src/main/res/`;
const svg = (await readFile(`${root}public/icon.svg`, 'utf8')).replace(
  '<svg ',
  '<svg width="100%" height="100%" ',
);
const DESK = '#d9cfbd';

// Launcher icon sizes per density (dp 48), and the adaptive foreground (dp 108).
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(path, width, height, inner, { round = false, transparent = false } = {}) {
  await page.setViewportSize({ width, height });
  await page.setContent(
    `<html><body style="margin:0;display:grid;place-items:center;width:${width}px;height:${height}px;
      background:${transparent ? 'transparent' : DESK};${round ? 'border-radius:50%;overflow:hidden;' : ''}">
      <div style="width:${inner}px;height:${inner}px">${svg}</div></body></html>`,
  );
  await page.screenshot({ path, omitBackground: transparent || round });
}

for (const [density, scale] of Object.entries(DENSITIES)) {
  const icon = Math.round(48 * scale);
  const dir = `${res}mipmap-${density}/`;
  await render(`${dir}ic_launcher.png`, icon, icon, icon);
  await render(`${dir}ic_launcher_round.png`, icon, icon, Math.round(icon * 0.86), { round: true });
  // Adaptive icons: the system masks a 108dp square; keep the note inside the 66dp safe zone.
  const fg = Math.round(108 * scale);
  await render(`${dir}ic_launcher_foreground.png`, fg, fg, Math.round(66 * scale), {
    transparent: true,
  });
}

// Splash screens: the note in the middle of the desk.
const SPLASH = {
  drawable: [480, 800],
  'drawable-port-mdpi': [320, 480],
  'drawable-port-hdpi': [480, 800],
  'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600],
  'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320],
  'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960],
  'drawable-land-xxxhdpi': [1920, 1280],
};
for (const [dir, [w, h]] of Object.entries(SPLASH)) {
  await render(`${res}${dir}/splash.png`, w, h, Math.round(Math.min(w, h) * 0.4));
}

await writeFile(
  `${res}values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${DESK.toUpperCase()}</color>\n</resources>\n`,
);
await browser.close();
console.log('android icons and splash screens written');
