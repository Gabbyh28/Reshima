import { StatusBar, Style } from '@capacitor/status-bar';
import { TEXT_SCALES, themeVars, type TextSize, type Theme } from '../theme/themes';
import { isNative } from './native';

/** Puts a theme on the page: its colors as custom properties, its paper as data attributes. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  for (const [name, value] of Object.entries(themeVars(theme))) root.style.setProperty(name, value);
  root.dataset.theme = theme.id;
  root.dataset.pattern = theme.pattern;
  root.dataset.margin = String(theme.margin);
  root.dataset.tape = String(theme.tape);
  root.dataset.flat = String(theme.flat);
  // A design's own typefaces and proportions; paper designs fall back to tokens.css.
  const type = theme.type;
  const set = (name: string, value: string | undefined) =>
    value === undefined ? root.style.removeProperty(name) : root.style.setProperty(name, value);
  set('--theme-hand', type?.hand);
  set('--theme-heading', type?.heading);
  set('--theme-num', type?.num);
  set('--theme-hand-scale', type ? String(type.handScale) : undefined);
  set('--line', type ? `${type.line}rem` : undefined);
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.desk);
  if (isNative()) {
    // Style.Dark means light icons, for a dark desk.
    void StatusBar.setStyle({ style: theme.dark ? Style.Dark : Style.Light }).catch(
      () => undefined,
    );
    void StatusBar.setBackgroundColor({ color: theme.colors.desk }).catch(() => undefined);
  }
}

/** Reading comfort: a larger text size, and "readable handwriting" (plain letters). */
export function applyReading(
  { textSize, readableFont }: { textSize: TextSize; readableFont: boolean },
  root: HTMLElement = document.documentElement,
): void {
  root.style.setProperty('--text-scale', String(TEXT_SCALES[textSize]));
  // Plain letters are bigger than handwriting at the same size: scale them like the print designs.
  if (readableFont) {
    root.style.setProperty('--font-hand', 'var(--font-ui)');
    root.style.setProperty('--hand-scale', '0.68');
  } else {
    root.style.removeProperty('--font-hand');
    root.style.removeProperty('--hand-scale');
  }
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
