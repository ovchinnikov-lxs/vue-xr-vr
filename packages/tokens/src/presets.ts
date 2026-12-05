/**
 * Four complete looks built only from the theme: colours, radii, type and
 * per-component styles (`components`). Every component follows, nothing is
 * set per instance. They double as examples of what a theme can change;
 * start from one with `defineTheme(neonTheme, { name: 'mine', ... })`.
 */
import { darkTheme, defineTheme, lightTheme, type ThemeTokens, type TypeStyle } from './core.js'

const type = (base: ThemeTokens, weights: Partial<Record<keyof ThemeTokens['typography'], TypeStyle['fontWeight']>>) =>
  Object.fromEntries(
    Object.entries(base.typography).map(([k, v]) => [k, { ...v, fontWeight: weights[k as keyof ThemeTokens['typography']] ?? v.fontWeight }]),
  ) as ThemeTokens['typography']

const isHeading = (p: Readonly<Record<string, unknown>>) => p.variant === 'title' || p.variant === 'headline'

/** Cyberpunk: near-black violet, cyan and magenta outlines, sharp corners, spaced-out headings. */
export const neonTheme: ThemeTokens = defineTheme(darkTheme, {
  name: 'neon',
  colors: {
    surface: 'rgba(10, 5, 24, 0.94)',
    surfaceRaised: '#160b33',
    surfaceSunken: '#06030f',
    border: '#ff2bd6',
    text: '#e8fbff',
    textMuted: '#9a8fc4',
    primary: '#22e8ff',
    primaryHover: '#7af2ff',
    primaryActive: '#00b8d4',
    onPrimary: '#06030f',
    secondary: 'rgba(255, 43, 214, 0.16)',
    secondaryHover: 'rgba(255, 43, 214, 0.3)',
    secondaryActive: 'rgba(255, 43, 214, 0.45)',
    onSecondary: '#ffd6f6',
    ghostHover: 'rgba(34, 232, 255, 0.12)',
    ghostActive: 'rgba(34, 232, 255, 0.24)',
    danger: '#ff3864',
    focusRing: '#fff700',
    disabled: '#1b1530',
    onDisabled: '#5f557f',
    scrim: 'rgba(5, 0, 15, 0.7)',
  },
  radius: { sm: 2, md: 3, lg: 4, full: 4 },
  typography: type(darkTheme, { label: 'semi-bold', title: 'bold', headline: 'bold' }),
  components: {
    XrPanel: { ui: { borderWidth: 2 } },
    XrText: (p) => (isHeading(p) && !p.color && !p.muted ? { ui: { letterSpacing: 3, color: '#ff2bd6' } } : {}),
    XrButton: (p) => ({
      ui: p.variant === 'ghost' || p.disabled ? {} : { borderWidth: 2, borderColor: p.variant === 'primary' ? '#7af2ff' : '#ff2bd6' },
      parts: { label: { letterSpacing: 2 } },
    }),
    XrToggle: { parts: { track: { borderWidth: 2, borderColor: '#22e8ff' }, thumb: { borderRadius: 1 } } },
    XrCheckbox: { parts: { box: { borderWidth: 2 } } },
    XrRadioGroup: { parts: { circle: { borderWidth: 2 } } },
    XrSlider: {
      parts: {
        track: { height: 4, borderWidth: 0, backgroundColor: 'rgba(34, 232, 255, 0.2)' },
        thumb: { width: 18, height: 18, borderRadius: 1, borderWidth: 0, backgroundColor: '#ff2bd6', transformRotateZ: 45 },
      },
    },
    XrProgress: { parts: { track: { backgroundColor: 'rgba(34, 232, 255, 0.15)' }, fill: { backgroundColor: '#ff2bd6' } } },
    XrTabs: { ui: { borderWidth: 1, borderColor: '#22e8ff' }, parts: { label: { letterSpacing: 1 } } },
    XrTextField: { ui: { borderWidth: 2 } },
    XrSelect: { parts: { trigger: { borderWidth: 2 }, popup: { borderWidth: 2, borderColor: '#ff2bd6' } } },
    XrKeyboard: { parts: { key: { borderWidth: 1, borderColor: 'rgba(34, 232, 255, 0.5)' } } },
    XrTooltip: { parts: { bubble: { borderWidth: 1, borderColor: '#22e8ff' } } },
    XrWindow: { parts: { bar: { backgroundColor: '#ff2bd6' } } },
  },
})

/** Frosted glass: translucent smoked panels, bright edges, pill shapes, white selection. */
export const glassTheme: ThemeTokens = defineTheme(darkTheme, {
  name: 'glass',
  colors: {
    surface: 'rgba(64, 74, 100, 0.45)',
    surfaceRaised: 'rgba(255, 255, 255, 0.14)',
    surfaceSunken: 'rgba(0, 0, 0, 0.24)',
    border: 'rgba(255, 255, 255, 0.3)',
    text: '#ffffff',
    textMuted: 'rgba(255, 255, 255, 0.68)',
    primary: '#f4f6fb',
    primaryHover: '#ffffff',
    primaryActive: '#d9dee9',
    onPrimary: '#141821',
    secondary: 'rgba(255, 255, 255, 0.16)',
    secondaryHover: 'rgba(255, 255, 255, 0.26)',
    secondaryActive: 'rgba(255, 255, 255, 0.1)',
    onSecondary: '#ffffff',
    ghostHover: 'rgba(255, 255, 255, 0.12)',
    ghostActive: 'rgba(255, 255, 255, 0.2)',
    danger: '#ff6b6b',
    focusRing: '#8fd0ff',
    disabled: 'rgba(255, 255, 255, 0.08)',
    onDisabled: 'rgba(255, 255, 255, 0.38)',
    scrim: 'rgba(0, 0, 0, 0.3)',
  },
  radius: { sm: 14, md: 22, lg: 40, full: 999 },
  typography: type(darkTheme, { title: 'semi-bold', headline: 'semi-bold' }),
  components: {
    // borderBend curves the border's light like a glass edge.
    XrPanel: { ui: { borderWidth: 2, borderBend: 0.6 } },
    XrButton: (p) => ({ ui: p.variant === 'ghost' ? {} : { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.4)', borderBend: 0.5 } }),
    XrToggle: { parts: { track: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)', borderBend: 0.5 } } },
    XrSlider: {
      parts: {
        track: { height: 10, borderWidth: 0 },
        thumb: { width: 28, height: 28, borderWidth: 0, backgroundColor: '#ffffff' },
      },
    },
    XrProgress: { parts: { track: { backgroundColor: 'rgba(255, 255, 255, 0.16)' } } },
    XrTextField: { ui: { borderBend: 0.5 } },
    XrSelect: { parts: { trigger: { borderBend: 0.5 }, popup: { borderBend: 0.6, borderWidth: 2 } } },
    XrKeyboard: { parts: { key: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.25)', borderBend: 0.5 } } },
    XrTooltip: { parts: { bubble: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)', borderBend: 0.5 } } },
  },
})

const INK = '#111111'
// A hard drop shadow drawn as a thicker right and bottom border.
// Widths only on stateful parts (a select trigger turns accent while open);
// the colour then comes from `colors.border`, which is ink here too.
const slabEdge = (width: number, offset: number) => ({ borderWidth: width, borderRightWidth: offset, borderBottomWidth: offset })
const slab = (width: number, offset: number) => ({ ...slabEdge(width, offset), borderColor: INK })

/** Neo-brutalism: cream paper, black ink, square corners, thick borders with hard offset shadows. */
export const brutalTheme: ThemeTokens = defineTheme(lightTheme, {
  name: 'brutal',
  colors: {
    surface: '#fff4d6',
    surfaceRaised: '#ffffff',
    surfaceSunken: '#ffe9a8',
    border: INK,
    text: INK,
    textMuted: '#4d4a40',
    primary: '#ffd23f',
    primaryHover: '#ffdc66',
    primaryActive: '#f5c400',
    onPrimary: INK,
    secondary: '#ffffff',
    secondaryHover: '#f3f3f3',
    secondaryActive: '#e6e6e6',
    onSecondary: INK,
    ghostHover: 'rgba(17, 17, 17, 0.07)',
    ghostActive: 'rgba(17, 17, 17, 0.14)',
    danger: '#c1121f',
    focusRing: '#2563eb',
    disabled: '#e9e2c9',
    onDisabled: '#8c8670',
    scrim: 'rgba(17, 17, 17, 0.4)',
  },
  radius: { sm: 0, md: 0, lg: 0, full: 0 },
  typography: type(lightTheme, { body: 'medium', label: 'bold', title: 'bold', headline: 'bold' }),
  components: {
    XrPanel: (p) => ({ ui: p.variant === 'surface' ? slab(3, 9) : { borderWidth: 3, borderColor: INK } }),
    XrButton: (p) => ({ ui: p.variant === 'ghost' || p.disabled ? {} : slab(3, 6) }),
    XrToggle: { parts: { track: { borderWidth: 3, borderColor: INK }, thumb: { backgroundColor: INK } } },
    XrCheckbox: { parts: { box: { borderWidth: 3 } } },
    XrRadioGroup: { parts: { circle: { borderWidth: 3 }, dot: { backgroundColor: INK } } },
    XrSlider: {
      parts: {
        track: { height: 14, borderWidth: 3, borderColor: INK },
        fill: { backgroundColor: '#ff6b9e' },
        thumb: { width: 20, height: 34, borderWidth: 3, borderColor: INK, backgroundColor: '#ffd23f' },
      },
    },
    XrProgress: { parts: { track: { height: 14, borderWidth: 3, borderColor: INK, backgroundColor: '#ffffff' }, fill: { height: 8, backgroundColor: '#ff6b9e' } } },
    XrTabs: { ui: { borderWidth: 3, borderColor: INK } },
    XrTextField: { ui: { borderWidth: 3 } },
    XrSelect: { parts: { trigger: slabEdge(3, 6), popup: slab(3, 6) } },
    XrKeyboard: { parts: { key: slab(2, 5) } },
    XrTooltip: { parts: { bubble: slab(2, 5) } },
    XrWindow: { parts: { bar: { backgroundColor: INK } } },
  },
})

/** Clay: soft pastels, very round, raised controls that sink deep on press. */
export const clayTheme: ThemeTokens = defineTheme(lightTheme, {
  name: 'clay',
  colors: {
    surface: '#efe9ff',
    surfaceRaised: '#faf8ff',
    surfaceSunken: '#ddd3fb',
    border: 'rgba(90, 60, 180, 0.14)',
    text: '#2d2250',
    textMuted: '#584e84',
    primary: '#ff7aa2',
    primaryHover: '#ff94b5',
    primaryActive: '#f0628d',
    onPrimary: '#2d2250',
    secondary: '#c4eedd',
    secondaryHover: '#d5f4e7',
    secondaryActive: '#ade4cf',
    onSecondary: '#1d4a3a',
    ghostHover: 'rgba(90, 60, 180, 0.08)',
    ghostActive: 'rgba(90, 60, 180, 0.15)',
    danger: '#c42b38',
    focusRing: '#6a45ff',
    disabled: '#e4def5',
    onDisabled: '#a39ac2',
    scrim: 'rgba(45, 34, 80, 0.3)',
  },
  radius: { sm: 16, md: 24, lg: 44, full: 999 },
  typography: type(lightTheme, { label: 'semi-bold', title: 'bold', headline: 'bold' }),
  // Controls stand 8 dmm off the panel and sink 12: a press you can feel with a fingertip.
  interaction: { pressDepth: 12 },
  components: {
    XrPanel: { ui: { borderWidth: 3, borderColor: 'rgba(255, 255, 255, 0.9)', borderBend: 0.8 } },
    XrButton: (p) => ({
      ui: p.variant === 'ghost' || p.disabled ? {} : { transformTranslateZ: 8, borderBottomWidth: 5, borderColor: 'rgba(45, 34, 80, 0.18)' },
    }),
    XrToggle: { parts: { track: { borderWidth: 0, borderBottomWidth: 4, borderColor: 'rgba(45, 34, 80, 0.15)' }, thumb: { backgroundColor: '#ffffff' } } },
    XrCheckbox: { parts: { box: { borderWidth: 2, borderBottomWidth: 4 } } },
    XrRadioGroup: { parts: { circle: { borderWidth: 2 } } },
    XrSlider: {
      parts: {
        track: { height: 16, borderWidth: 0 },
        thumb: { width: 32, height: 32, borderWidth: 0, borderBottomWidth: 5, borderColor: 'rgba(45, 34, 80, 0.2)', backgroundColor: '#ffffff' },
      },
    },
    XrProgress: { parts: { track: { backgroundColor: '#ddd3fb' } } },
    XrTabs: { parts: { selected: { transformTranslateZ: 6, borderBottomWidth: 4, borderColor: 'rgba(45, 34, 80, 0.18)' } } },
    XrSelect: { parts: { trigger: { borderBottomWidth: 4 } } },
    XrKeyboard: { parts: { key: { transformTranslateZ: 4, borderBottomWidth: 4, borderColor: 'rgba(45, 34, 80, 0.15)' } } },
  },
})

/** The four presets, by name, for a switcher. */
export const themePresets = { neon: neonTheme, glass: glassTheme, brutal: brutalTheme, clay: clayTheme } as const
