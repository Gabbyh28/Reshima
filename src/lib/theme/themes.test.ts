import { contrast } from './contrast';
import { resolveTheme, THEME_IDS, THEMES, themeVars, type ThemeColors } from './themes';

const INKS: (keyof ThemeColors)[] = [
  'inkBlue',
  'inkGreen',
  'inkPurple',
  'inkSepia',
  'inkTeal',
  'inkBlack',
  'inkRed',
  'inkHeading',
  'inkMuted',
];

describe.each(THEME_IDS)('theme %s', (id) => {
  const { colors } = THEMES[id];

  it.each(INKS)('%s is readable (AA, 4.5:1) on the paper', (ink) => {
    expect(contrast(colors[ink], colors.paper)).toBeGreaterThanOrEqual(4.5);
  });

  it('buttons, toasts and the suggestion slip are readable too', () => {
    // Primary buttons: paper-colored text on the accent.
    expect(contrast(colors.paper, colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.accent, colors.paper)).toBeGreaterThanOrEqual(4.5);
    // Department headings on their strip (or straight on the paper).
    const band = colors.band === 'transparent' ? colors.paper : colors.band;
    expect(contrast(colors.bandInk, band)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.check, colors.paper)).toBeGreaterThanOrEqual(3);
    expect(contrast(colors.toastInk, colors.toast)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.toastAction, colors.toast)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.slipInk, colors.slip)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('themes', () => {
  it('become CSS custom properties', () => {
    expect(themeVars(THEMES.classic)).toMatchObject({
      '--paper': '#fbf7ea',
      '--ink-blue': '#1f3d8a',
      '--shadow-rgb': '60 45 20',
    });
  });

  it('auto follows the system: classic by day, kraft at night', () => {
    expect(resolveTheme('auto', false).id).toBe('classic');
    expect(resolveTheme('auto', true).id).toBe('kraft');
    expect(resolveTheme('chalk', false).id).toBe('chalk');
  });
});
