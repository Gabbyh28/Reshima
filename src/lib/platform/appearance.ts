import { TEXT_SCALES, themeVars, type TextSize, type Theme } from '../theme/themes';

/** Puts a theme on the page: its colors as custom properties, its paper as data attributes. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(themeVars(theme))) root.style.setProperty(name, value);
  root.dataset.theme = theme.id;
  root.dataset.pattern = theme.pattern;
  root.dataset.margin = String(theme.margin);
  root.dataset.tape = String(theme.tape);
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.desk);
}

/** Reading comfort: a larger text size, and "readable handwriting" (plain letters). */
export function applyReading(
  { textSize, readableFont }: { textSize: TextSize; readableFont: boolean },
  root: HTMLElement = document.documentElement,
): void {
  root.style.setProperty('--text-scale', String(TEXT_SCALES[textSize]));
  if (readableFont) root.style.setProperty('--font-hand', 'var(--font-ui)');
  else root.style.removeProperty('--font-hand');
  root.dataset.readable = String(readableFont);
}

/** Calls back with the system's dark-mode preference now and whenever it changes. */
export function watchSystemDark(onChange: (dark: boolean) => void): () => void {
  const query = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!query) {
    onChange(false);
    return () => undefined;
  }
  onChange(query.matches);
  const listener = (event: MediaQueryListEvent) => onChange(event.matches);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
