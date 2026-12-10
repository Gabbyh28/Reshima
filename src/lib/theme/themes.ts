/**
 * The looks the note can take. Each theme is a set of CSS custom properties (applied on <html>
 * by applyTheme) plus a paper pattern. Colors live here, not in CSS, so a unit test can check
 * that every ink stays readable (WCAG AA) on every paper.
 */
export const THEME_IDS = [
  'classic',
  'grid',
  'sticky',
  'kraft',
  'chalk',
  'shelf',
  'receipt',
  'calm',
  'shuk',
  'window',
] as const;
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
  /** Buttons, links, focus rings and the active tab: the design's own color, apart from the inks. */
  accent: string;
  /** Behind department headings (a supermarket shelf strip), or transparent. */
  band: string;
  bandInk: string;
  /** A ticked box. */
  check: string;
}

/** A design's own typefaces and proportions; paper designs use the handwriting defaults. */
export interface ThemeType {
  /** Item names and other written text. */
  hand: string;
  /** The title and department headings. */
  heading: string;
  num: string;
  /** Hand text sizes are tuned for the handwriting face, whose letters are small: other faces scale down. */
  handScale: number;
  /** Row height (rem). */
  line: number;
}

export interface Theme {
  id: ThemeId;
  dark: boolean;
  pattern: PaperPattern;
  /** The red double margin line on the start side. */
  margin: boolean;
  /** The strip of tape holding the note. */
  tape: boolean;
  /** A flat design instead of paper: no tilt or texture, a tick box on each row. */
  flat: boolean;
  type?: ThemeType;
  colors: ThemeColors;
}

const paperExtras = (inkBlue: string, inkHeading: string, check: string) => ({
  accent: inkBlue,
  band: 'transparent',
  bandInk: inkHeading,
  check,
});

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
    flat: false,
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
      ...paperExtras('#1f3d8a', '#2a2a33', '#1d5e3a'),
    },
  },
  // A school notebook: squared paper, a crisp white page and a pencil-grey heading.
  grid: {
    id: 'grid',
    dark: false,
    flat: false,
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
      ...paperExtras('#1f3d8a', '#33363b', '#1d5e3a'),
    },
  },
  // A yellow sticky note on a cork board.
  sticky: {
    id: 'sticky',
    dark: false,
    flat: false,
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
      ...paperExtras('#1f3d8a', '#2a2a33', '#1d5e3a'),
    },
  },
  // Night: dark kraft paper and light ink, easy on the eyes in a dark kitchen.
  kraft: {
    id: 'kraft',
    dark: true,
    flat: false,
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
      ...paperExtras('#a9c1ff', '#f4ecdb', '#98dbb0'),
    },
  },
  // A green chalkboard in a wooden frame, written in chalk.
  chalk: {
    id: 'chalk',
    dark: true,
    flat: false,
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
      ...paperExtras('#b2ceff', '#f5f5ee', '#bdf2c7'),
    },
  },
  // A supermarket aisle: a yellow shelf strip for each department, bold print, big tick circles.
  shelf: {
    id: 'shelf',
    dark: false,
    flat: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    type: {
      hand: "'Assistant', 'Rubik', sans-serif",
      heading: "'Secular One', 'Assistant', sans-serif",
      num: "'Assistant', 'Rubik', sans-serif",
      handScale: 0.66,
      line: 3.5,
    },
    colors: {
      ...lightCommon,
      desk: '#fbfcfa',
      deskShade: '#e3e8ec',
      deskGlow: 'transparent',
      paper: '#fbfcfa',
      paperShade: '#f1f4f6',
      rule: 'rgb(20 50 79 / 0.12)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkHeading: '#14324f',
      inkMuted: '#4a5b6b',
      slip: '#fff0a6',
      slipInk: '#14324f',
      tintAccent: 'rgb(20 50 79 / 0.07)',
      accent: '#14324f',
      band: '#ffd400',
      bandInk: '#14324f',
      check: '#1f7a4d',
    },
  },
  // A till receipt: one long white strip, dashed rules, a tick box and dotted leaders on each line.
  receipt: {
    id: 'receipt',
    dark: false,
    flat: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    type: {
      hand: "'IBM Plex Sans Hebrew', 'Rubik', sans-serif",
      heading: "'IBM Plex Sans Hebrew', 'Rubik', sans-serif",
      num: "'IBM Plex Mono', 'IBM Plex Sans Hebrew', monospace",
      handScale: 0.62,
      line: 3.1,
    },
    colors: {
      ...lightCommon,
      desk: '#d6dce1',
      deskShade: '#c3cad0',
      deskGlow: 'rgb(255 255 255 / 0.35)',
      paper: '#fffffe',
      paperShade: '#f4f5f6',
      rule: 'rgb(42 42 46 / 0.25)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkHeading: '#2a2a2e',
      inkMuted: '#5e5e66',
      slip: '#ede7f6',
      slipInk: '#2a2a2e',
      tintAccent: 'rgb(42 42 46 / 0.06)',
      accent: '#2a2a2e',
      band: 'transparent',
      bandInk: '#5e5e66',
      check: '#2a2a2e',
    },
  },
  // Calm and roomy for one hand: big rows, a big counter, soft sage and plum.
  calm: {
    id: 'calm',
    dark: false,
    flat: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    type: {
      hand: "'Varela Round', 'Rubik', sans-serif",
      heading: "'Varela Round', 'Rubik', sans-serif",
      num: "'Varela Round', 'Rubik', sans-serif",
      handScale: 0.64,
      line: 4,
    },
    colors: {
      ...lightCommon,
      desk: '#edf1ec',
      deskShade: '#dce4db',
      deskGlow: 'transparent',
      paper: '#fbfcfa',
      paperShade: '#f2f5f1',
      rule: 'rgb(29 59 47 / 0.12)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkHeading: '#1d3b2f',
      inkMuted: '#4f6a5a',
      slip: '#f3e6ef',
      slipInk: '#1d3b2f',
      tintAccent: 'rgb(123 63 107 / 0.09)',
      accent: '#7b3f6b',
      band: 'transparent',
      bandInk: '#4f6a5a',
      check: '#7b3f6b',
    },
  },
  // An Israeli market at dusk: a painted stall across the top (public/designs/shuk-hero.webp,
  // made with Higgsfield), amber signs over each department, the list on the evening sky.
  shuk: {
    id: 'shuk',
    dark: true,
    flat: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    type: {
      hand: "'Assistant', 'Rubik', sans-serif",
      heading: "'Secular One', 'Assistant', sans-serif",
      num: "'Assistant', 'Rubik', sans-serif",
      handScale: 0.66,
      line: 3.5,
    },
    colors: {
      ...darkCommon,
      desk: '#0e1a2b',
      deskShade: '#0a1320',
      deskGlow: 'transparent',
      // The color the illustration fades into, so the picture melts into the list.
      paper: '#142841',
      paperShade: '#10223a',
      rule: 'rgb(255 255 255 / 0.1)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkBlue: '#a9c8ff',
      inkGreen: '#9be0b0',
      inkPurple: '#d9b8ff',
      inkSepia: '#f1c79a',
      inkTeal: '#8fdbe4',
      inkBlack: '#f5efe4',
      inkRed: '#ff9d90',
      inkHeading: '#f7f1e6',
      inkMuted: '#b9c3d1',
      slip: '#2a3f5f',
      slipInk: '#f7f1e6',
      tintAccent: 'rgb(242 181 68 / 0.14)',
      accent: '#f2b544',
      band: '#f2b544',
      bandInk: '#142841',
      check: '#f2b544',
    },
  },
  // A window open onto the sea: the painting (public/designs/window-bg.webp, made with Higgsfield)
  // fills the screen and stays put, while the list slides over it on frosted glass.
  window: {
    id: 'window',
    dark: false,
    flat: true,
    pattern: 'plain',
    margin: false,
    tape: false,
    type: {
      hand: "'Assistant', 'Rubik', sans-serif",
      heading: "'Frank Ruhl Libre', 'Assistant', serif",
      num: "'Assistant', 'Rubik', sans-serif",
      handScale: 0.66,
      line: 3.5,
    },
    colors: {
      ...lightCommon,
      // The sunlit wall around the window: the status bar and the edges on a wide screen.
      desk: '#e8c9a0',
      deskShade: '#d9b385',
      deskGlow: 'transparent',
      // The glass: a warm white, mostly opaque (see PaperSheet.module.css), so text keeps its contrast.
      paper: '#fdf8f1',
      paperShade: '#f6eee2',
      rule: 'rgb(23 64 92 / 0.12)',
      marginRule: 'transparent',
      tape: 'transparent',
      tapeEdge: 'transparent',
      inkHeading: '#16324a',
      inkMuted: '#4d5f6e',
      slip: '#fde3ec',
      slipInk: '#16324a',
      tintAccent: 'rgb(23 96 140 / 0.1)',
      // Aegean blue for buttons and the department pills, bougainvillea for ticks.
      accent: '#17608c',
      band: '#17608c',
      bandInk: '#ffffff',
      check: '#b02a63',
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
