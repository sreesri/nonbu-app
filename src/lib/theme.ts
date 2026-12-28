import { useColorScheme } from 'react-native';

/**
 * Design tokens, in three layers:
 *   1. `palette`   — raw colors: leaf green and peach on warm neutrals. Never used directly by UI.
 *   2. semantic    — what a color *means* (background, text, primary, danger…), per scheme.
 *   3. component   — what each component paints with, derived from the semantic layer.
 * Screens use semantic tokens; shared components in `src/components/` use component tokens.
 * All text/background pairs (including on the tints) meet WCAG AA (4.5:1) and bars/graphics
 * meet 3:1 against cards and tracks, in both schemes.
 */
export const palette = {
  white: '#FFFFFF',
  /** Brand: leaf green, with a pale tint for fasting surfaces. */
  leaf: { 100: '#E3F3EA', 300: '#6BD19C', 700: '#18744D', 900: '#163126', 950: '#0B1F15' },
  /** Accent: peach, for eating and highlights. */
  peach: { 100: '#FCEADF', 300: '#FFA683', 400: '#FF9A6E', 600: '#D05A2C', 700: '#A6472A', 900: '#36231A' },
  /** Warm neutrals for light-mode surfaces and text. */
  sand: { 50: '#FBF7F1', 100: '#F4EEE5', 200: '#E9E1D5', 600: '#5A665F', 950: '#1C2620' },
  /** Deep green-grey surfaces for dark mode. */
  moss: { 100: '#EDF3EF', 400: '#9FB2A7', 700: '#2C3C34', 800: '#203029', 900: '#17221C', 950: '#0F1713' },
  // Data colors for macros and body tracking.
  sky: { 100: '#E6EFF9', 300: '#8DC0EA', 700: '#2F74AD', 900: '#1A2836' },
  gold: { 300: '#F0C35A', 700: '#A06E00' },
  plum: { 300: '#C8A5E8', 700: '#8250A6' },
  teal: { 300: '#6AD1CC', 700: '#16807F' },
  red: { 300: '#FF7D70', 700: '#C0352B' },
} as const;

const light = {
  background: palette.sand[50],
  surface: palette.white,
  surfaceMuted: palette.sand[100],
  border: palette.sand[200],
  text: palette.sand[950],
  textMuted: palette.sand[600],
  primary: palette.leaf[700],
  primaryText: palette.white,
  accent: palette.peach[700],
  accentText: palette.white,
  danger: palette.red[700],
  scrim: 'rgba(28,38,32,0.45)',
  shadow: 'rgba(28,38,32,0.08)',
  fasting: palette.leaf[700],
  eating: palette.peach[600],
  body: palette.sky[700],
  protein: palette.sky[700],
  carbs: palette.gold[700],
  fat: palette.plum[700],
  fiber: palette.teal[700],
  /** Soft backgrounds that mark a section: fasting, eating/food, body. */
  tintFasting: palette.leaf[100],
  tintEating: palette.peach[100],
  tintBody: palette.sky[100],
};

type ColorTokens = { [K in keyof typeof light]: string };

const dark: ColorTokens = {
  background: palette.moss[950],
  surface: palette.moss[900],
  surfaceMuted: palette.moss[800],
  border: palette.moss[700],
  text: palette.moss[100],
  textMuted: palette.moss[400],
  primary: palette.leaf[300],
  primaryText: palette.leaf[950],
  accent: palette.peach[300],
  accentText: palette.leaf[950],
  danger: palette.red[300],
  scrim: 'rgba(0,0,0,0.6)',
  shadow: 'rgba(0,0,0,0.3)',
  fasting: palette.leaf[300],
  eating: palette.peach[400],
  body: palette.sky[300],
  protein: palette.sky[300],
  carbs: palette.gold[300],
  fat: palette.plum[300],
  fiber: palette.teal[300],
  tintFasting: palette.leaf[900],
  tintEating: palette.peach[900],
  tintBody: palette.sky[900],
};

function componentTokens(c: ColorTokens) {
  return {
    header: { bg: c.surface, fg: c.text },
    tabBar: { bg: c.surface, border: c.border, active: c.primary, inactive: c.textMuted },
    fab: { bg: c.primary, fg: c.primaryText, shadow: c.shadow },
    card: { bg: c.surface, border: c.border, shadow: c.shadow },
    button: {
      primary: { bg: c.primary, fg: c.primaryText },
      secondary: { bg: c.surfaceMuted, fg: c.text },
      danger: { bg: c.surfaceMuted, fg: c.danger },
    },
    chip: {
      bg: c.surfaceMuted,
      fg: c.text,
      border: c.border,
      selectedBg: c.primary,
      selectedFg: c.primaryText,
      selectedBorder: c.primary,
    },
    input: { bg: c.surface, fg: c.text, border: c.border, placeholder: c.textMuted },
    progress: { track: c.surfaceMuted, fill: c.primary, over: c.danger, marker: c.surface },
    chart: { goalLine: c.textMuted, label: c.textMuted, over: c.danger },
    banner: { bg: c.primary, fg: c.primaryText },
    sheet: { bg: c.surface, handle: c.border, scrim: c.scrim },
    wheel: { bg: c.surfaceMuted, band: c.surface, bandBorder: c.border, selected: c.primary, item: c.text, faded: c.textMuted },
    spinner: c.primary,
  };
}

function buildTheme(colors: ColorTokens) {
  return { ...colors, ...componentTokens(colors) };
}

/** Both schemes, for code that renders outside React (the home-screen widget). */
export const themes = { light: buildTheme(light), dark: buildTheme(dark) };

export type Theme = ReturnType<typeof buildTheme>;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? themes.dark : themes.light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };
