/**
 * The looks the note can take. Each theme is a set of CSS custom properties (applied on <html>
 * by applyTheme) plus a paper pattern. Colors live here, not in CSS, so a unit test can check
 * that every ink stays readable (WCAG AA) on every paper.
 */
export const THEME_IDS = ['classic', 'grid', 'sticky', 'kraft', 'chalk'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export type PaperPattern = 'ruled' | 'grid' | 'plain';

/** The color tokens every theme defines (see tokens.css for what each one is for). */
export interface ThemeColors {
  desk: string;
  deskShade: string;
  /** The soft light at the top of the desk. */
  deskGlow: string;
  paper: string;
  paperShade: string;
  rule: string;
  marginRule: string;
  tape: string;
  tapeEdge: string;
  inkBlue: string;
  inkGreen: string;
  inkPurple: string;
  inkSepia: string;
  inkTeal: string;
  inkBlack: string;
  inkRed: string;
  inkHeading: string;
  inkMuted: string;
  /** "r g b" of shadows and the dimmed backdrop behind sheets. */
  shadowRgb: string;
  hairline: string;
  tintAccent: string;
  tintDanger: string;
  tintSuccess: string;
  toast: string;
  toastInk: string;
  toastAction: string;
  slip: string;
  slipInk: string;
}

export interface Theme {
  id: ThemeId;
  dark: boolean;
  pattern: PaperPattern;
  /** The red double margin line on the start side. */
  margin: boolean;
  /** The strip of tape holding the note. */
  tape: boolean;
  colors: ThemeColors;
}

const lightCommon = {
  deskGlow: 'rgb(255 255 255 / 0.35)',
  shadowRgb: '60 45 20',
  hairline: 'rgb(0 0 0 / 0.15)',
  tintAccent: 'rgb(31 61 138 / 0.08)',
  tintDanger: 'rgb(184 31 40 / 0.07)',
  tintSuccess: 'rgb(29 94 58 / 0.1)',
  toast: '#2d2a26',
  toastInk: '#fbf7ea',
  toastAction: '#ffd98a',
  inkBlue: '#1f3d8a',
  inkGreen: '#1d5e3a',
  inkPurple: '#5a2b86',
  inkSepia: '#6b3a1c',
  inkTeal: '#0d5866',
  inkBlack: '#262626',
  inkRed: '#b81f28',
  inkHeading: '#2a2a33',
} satisfies Partial<ThemeColors>;

const darkCommon = {
  deskGlow: 'rgb(255 255 255 / 0.05)',
  shadowRgb: '0 0 0',
  hairline: 'rgb(255 255 255 / 0.2)',
  tintAccent: 'rgb(157 184 255 / 0.14)',
  tintDanger: 'rgb(255 138 128 / 0.14)',
  tintSuccess: 'rgb(143 214 168 / 0.14)',
  toast: '#f3ead8',
  toastInk: '#2d2a26',
  toastAction: '#8a4b00',
} satisfies Partial<ThemeColors>;

export const THEMES: Record<ThemeId, Theme> = {
  classic: {
    id: 'classic',
    dark: false,
    pattern: 'ruled',
    margin: true,
    tape: true,
    colors: {
      ...lightCommon,
      desk: '#d9cfbd',
      deskShade: '#c9bda7',
      paper: '#fbf7ea',
      paperShade: '#f1ead6',
      rule: 'rgb(84 128 190 / 0.34)',
      marginRule: 'rgb(208 70 70 / 0.55)',
      tape: 'rgb(240 232 196 / 0.78)',
      tapeEdge: 'rgb(120 105 70 / 0.3)',
      inkMuted: '#5f5a4e',
      slip: '#fff3a8',
      slipInk: '#2a2a33',
    },
  },
  // A school notebook: squared paper, a crisp white page and a pencil-grey heading.
  grid: {
    id: 'grid',
    dark: false,
    pattern: 'grid',
    margin: true,
    tape: false,
    colors: {
      ...lightCommon,
      desk: '#cfd6dc',
      deskShade: '#b9c2ca',
      paper: '#fdfdfb',
      paperShade: '#f0f1ee',
      rule: 'rgb(70 120 160 / 0.22)',
      marginRule: 'rgb(208 70 70 / 0.5)',
      tape: 'rgb(230 236 240 / 0.7)',
      tapeEdge: 'rgb(80 90 100 / 0.3)',
      inkHeading: '#33363b',
      inkMuted: '#555a60',
      slip: '#d9f0ff',
      slipInk: '#1d2a3a',
    },
  },
  // A yellow sticky note on a cork board.
  sticky: {
    id: 'sticky',
    dark: false,
    pattern: 'ruled',
    margin: false,
    tape: false,
    colors: {
      ...lightCommon,
      desk: '#c49a6c',
      deskShade: '#a97f52',
      paper: '#fff4a6',
      paperShade: '#f5e27a',
      rule: 'rgb(150 120 20 / 0.18)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkMuted: '#5c5128',
      slip: '#ffd6e0',
      slipInk: '#3a1f28',
    },
  },
  // Night: dark kraft paper and light ink, easy on the eyes in a dark kitchen.
  kraft: {
    id: 'kraft',
    dark: true,
    pattern: 'ruled',
    margin: true,
    tape: true,
    colors: {
      ...darkCommon,
      desk: '#1c1814',
      deskShade: '#141110',
      paper: '#3a2e21',
      paperShade: '#30261b',
      rule: 'rgb(235 205 160 / 0.17)',
      marginRule: 'rgb(240 130 115 / 0.42)',
      tape: 'rgb(215 200 165 / 0.3)',
      tapeEdge: 'rgb(0 0 0 / 0.4)',
      inkBlue: '#a9c1ff',
      inkGreen: '#98dbb0',
      inkPurple: '#d6b6f7',
      inkSepia: '#eec39a',
      inkTeal: '#8fd8e2',
      inkBlack: '#f1e8d8',
      inkRed: '#ff9a8f',
      inkHeading: '#f4ecdb',
      inkMuted: '#cdbfa6',
      slip: '#5e4e2e',
      slipInk: '#f8efd8',
    },
  },
  // A green chalkboard in a wooden frame, written in chalk.
  chalk: {
    id: 'chalk',
    dark: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    colors: {
      ...darkCommon,
      desk: '#5b4330',
      deskShade: '#4a3626',
      paper: '#23382e',
      paperShade: '#1e3128',
      rule: 'rgb(255 255 255 / 0.09)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkBlue: '#b2ceff',
      inkGreen: '#bdf2c7',
      inkPurple: '#e3caff',
      inkSepia: '#f3d5ae',
      inkTeal: '#a5e8ec',
      inkBlack: '#f5f5ee',
      inkRed: '#ffa79e',
      inkHeading: '#f5f5ee',
      inkMuted: '#c9d6cd',
      slip: '#34503f',
      slipInk: '#f5f5ee',
    },
  },
};

const cssName = (key: string) => `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

/** The custom properties a theme sets, e.g. { '--ink-blue': '#1f3d8a', ... }. */
export function themeVars(theme: Theme): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(theme.colors)) vars[cssName(key)] = value;
  return vars;
}

/** "Auto" follows the system: classic by day, kraft at night. */
export function resolveTheme(choice: ThemeId | 'auto', systemDark: boolean): Theme {
  if (choice === 'auto') return THEMES[systemDark ? 'kraft' : 'classic'];
  return THEMES[choice];
}

/** Three text sizes; everything (rows, ruled lines) is in rem, so the whole note scales. */
export const TEXT_SCALES = { normal: 1, large: 1.15, xlarge: 1.3 } as const;
export type TextSize = keyof typeof TEXT_SCALES;
export const TEXT_SIZES = Object.keys(TEXT_SCALES) as TextSize[];
