/**
 * Three design languages built only from the theme. They differ in more
 * than colour: each has its own panel shader (`panelMaterialClass`), its own
 * ornaments (`decor`), shapes and type, and its own entrance (`motion`).
 * Every component follows; nothing is set per instance. Start your own from
 * one with `defineTheme(holoTheme, { name: 'mine', ... })`.
 *
 * The shader names (`aurora`, `holo`, `grain`, `segments`) are built into
 * vue-xr-ui; register more with `defineXrPanelEffect`.
 */
import { darkTheme, defineTheme, lightTheme, type Decor, type ThemeTokens } from './core.js'

type Props = Readonly<Record<string, unknown>>
const isHeading = (p: Props) => p.variant === 'title' || p.variant === 'headline'
const plain = (p: Props) => p.variant === 'ghost' || p.disabled

// ---------------------------------------------------------------- Aurora

const AURORA_GLOW = '#7cf5e1'

/** Rings of light that keep rippling out of a control, like a slow sonar. */
const ripple = (color: string, spread: number, radius: number): Decor[] =>
  [0, 0.5].map((offset) => ({
    ui: {
      positionTop: -spread,
      positionLeft: -spread,
      positionRight: -spread,
      positionBottom: -spread,
      borderRadius: radius,
      borderWidth: 3,
      borderColor: color,
    },
    animate: [
      { property: 'transformScale', from: 0.98, to: 1.3, period: 2.4, ease: 'linear', offset },
      { property: 'opacity', from: 0.9, to: 0, period: 2.4, ease: 'linear', offset },
    ],
  }))

/**
 * Liquid Aurora: deep night glass with slow colour flowing inside every
 * panel, an iridescent rim that shifts as you move, light type, pill
 * controls that breathe, panels that rise into place.
 */
export const auroraTheme: ThemeTokens = defineTheme(darkTheme, {
  name: 'aurora',
  colors: {
    surface: 'rgba(8, 10, 28, 0.86)',
    surfaceRaised: 'rgba(255, 255, 255, 0.08)',
    surfaceSunken: 'rgba(0, 0, 0, 0.3)',
    border: 'rgba(180, 200, 255, 0.35)',
    text: '#f3f1ff',
    textMuted: '#b4b1d8',
    primary: '#c9b8ff',
    primaryHover: '#ddd1ff',
    primaryActive: '#b39dff',
    onPrimary: '#140c33',
    secondary: 'rgba(255, 255, 255, 0.12)',
    secondaryHover: 'rgba(255, 255, 255, 0.2)',
    secondaryActive: 'rgba(255, 255, 255, 0.08)',
    onSecondary: '#ffffff',
    ghostHover: 'rgba(201, 184, 255, 0.12)',
    ghostActive: 'rgba(201, 184, 255, 0.22)',
    danger: '#ff8fa3',
    focusRing: '#7cf5e1',
    disabled: 'rgba(255, 255, 255, 0.06)',
    onDisabled: 'rgba(255, 255, 255, 0.35)',
    scrim: 'rgba(4, 4, 16, 0.5)',
  },
  radius: { sm: 16, md: 26, lg: 48, full: 999 },
  typography: {
    caption: { fontSize: 14, lineHeight: 1.45, fontWeight: 'normal' },
    body: { fontSize: 18, lineHeight: 1.55, fontWeight: 'normal' },
    label: { fontSize: 18, lineHeight: 1.2, fontWeight: 'medium' },
    title: { fontSize: 28, lineHeight: 1.2, fontWeight: 'normal' },
    headline: { fontSize: 40, lineHeight: 1.1, fontWeight: 'normal' },
  },
  motion: { enter: 'rise', duration: 900 },
  components: {
    XrPanel: (p) => ({ ui: p.variant === 'surface' ? { panelMaterialClass: 'aurora', borderWidth: 3 } : { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)' } }),
    XrText: (p) => (isHeading(p) ? { ui: { letterSpacing: -1 } } : {}),
    XrButton: (p) =>
      plain(p)
        ? {}
        : p.variant === 'primary'
          ? { ui: { panelMaterialClass: 'aurora', borderWidth: 2, borderRadius: 999 }, decor: ripple(AURORA_GLOW, 4, 999) }
          : { ui: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.25)', borderRadius: 999 } },
    XrToggle: { parts: { track: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.3)' }, thumb: { backgroundColor: '#ffffff' } } },
    XrSlider: {
      parts: {
        track: { height: 6, borderWidth: 0, backgroundColor: 'rgba(255, 255, 255, 0.14)' },
        fill: { backgroundColor: '#7cf5e1' },
        // A glowing orb: a white core in a wide translucent halo.
        thumb: { width: 34, height: 34, borderWidth: 9, borderColor: 'rgba(124, 245, 225, 0.35)', backgroundColor: '#ffffff' },
      },
    },
    XrProgress: { parts: { track: { height: 6, backgroundColor: 'rgba(255, 255, 255, 0.14)' }, fill: { height: 6, backgroundColor: '#7cf5e1' } } },
    XrTabs: { ui: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)' }, parts: { selected: { panelMaterialClass: 'aurora', borderWidth: 2 } } },
    XrSelect: { parts: { trigger: { borderRadius: 999 }, popup: { panelMaterialClass: 'aurora', borderWidth: 2 } } },
    XrTextField: { ui: { borderRadius: 999 } },
    XrKeyboard: { parts: { key: { borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)' } } },
    XrTooltip: { parts: { bubble: { panelMaterialClass: 'aurora', borderWidth: 2 } } },
    XrWindow: { parts: { bar: { backgroundColor: '#c9b8ff' } } },
  },
})

// ---------------------------------------------------------------- Holo HUD

const CYAN = '#3ff2ff'
const AMBER = '#ffb000'

/** Four L-shaped brackets just outside the corners, instead of a border. */
const brackets = (size: number, width: number, inset: number, color: string, pulse = false): Decor[] =>
  (
    [
      { positionTop: inset, positionLeft: inset, borderTopWidth: width, borderLeftWidth: width },
      { positionTop: inset, positionRight: inset, borderTopWidth: width, borderRightWidth: width },
      { positionBottom: inset, positionLeft: inset, borderBottomWidth: width, borderLeftWidth: width },
      { positionBottom: inset, positionRight: inset, borderBottomWidth: width, borderRightWidth: width },
    ] as const
  ).map((corner, i) => ({
    ui: { width: size, height: size, borderColor: color, ...corner },
    ...(pulse ? { animate: [{ property: 'opacity', from: 0.45, to: 1, period: 1.8, offset: i * 0.12 }] } : {}),
  }))

/** A blinking status tag in the top edge. */
const statusTag: Decor = {
  text: 'SYS.ONLINE',
  ui: { positionTop: -26, positionRight: 18, fontSize: 12, letterSpacing: 3, color: AMBER, fontWeight: 'bold' },
  animate: [{ property: 'opacity', from: 1, to: 0.25, period: 1.4, ease: 'blink' }],
}

/**
 * Holo HUD: a hologram rather than an object. No plate edges, only
 * corner brackets; scanlines, a sweeping band and flicker in the light
 * itself (the `holo` shader); square segmented meters; wide-tracked caps-style labels; panels
 * glitch in.
 */
export const holoTheme: ThemeTokens = defineTheme(darkTheme, {
  name: 'holo',
  colors: {
    surface: 'rgba(0, 28, 40, 0.7)',
    surfaceRaised: 'rgba(63, 242, 255, 0.1)',
    surfaceSunken: 'rgba(0, 0, 0, 0.35)',
    border: 'rgba(63, 242, 255, 0.45)',
    text: '#d8fdff',
    textMuted: '#7fc4cc',
    primary: CYAN,
    primaryHover: '#8ff8ff',
    primaryActive: '#00c8d8',
    onPrimary: '#001a20',
    secondary: 'rgba(63, 242, 255, 0.12)',
    secondaryHover: 'rgba(63, 242, 255, 0.24)',
    secondaryActive: 'rgba(63, 242, 255, 0.36)',
    onSecondary: '#d8fdff',
    ghostHover: 'rgba(63, 242, 255, 0.12)',
    ghostActive: 'rgba(63, 242, 255, 0.24)',
    danger: '#ff5a5a',
    focusRing: AMBER,
    disabled: 'rgba(63, 242, 255, 0.05)',
    onDisabled: 'rgba(216, 253, 255, 0.35)',
    scrim: 'rgba(0, 10, 14, 0.6)',
  },
  radius: { sm: 0, md: 0, lg: 0, full: 0 },
  typography: {
    caption: { fontSize: 13, lineHeight: 1.4, fontWeight: 'medium' },
    body: { fontSize: 17, lineHeight: 1.45, fontWeight: 'normal' },
    label: { fontSize: 16, lineHeight: 1.2, fontWeight: 'bold' },
    title: { fontSize: 22, lineHeight: 1.25, fontWeight: 'bold' },
    headline: { fontSize: 30, lineHeight: 1.2, fontWeight: 'bold' },
  },
  motion: { enter: 'glitch', duration: 750 },
  components: {
    XrPanel: (p) =>
      p.variant === 'surface'
        ? { ui: { panelMaterialClass: 'holo', borderWidth: 0 }, decor: [...brackets(36, 3, -10, CYAN, true), statusTag] }
        : { ui: { borderWidth: 1, borderColor: 'rgba(63, 242, 255, 0.25)' } },
    XrText: (p) => (isHeading(p) && !p.color && !p.muted ? { ui: { letterSpacing: 6, color: CYAN } } : { ui: { letterSpacing: 0.5 } }),
    XrButton: (p) =>
      plain(p)
        ? { parts: { label: { letterSpacing: 3 } } }
        : {
            ui: p.variant === 'primary' ? { panelMaterialClass: 'holo', borderWidth: 0 } : { borderWidth: 0 },
            parts: { label: { letterSpacing: 3 } },
            decor: brackets(12, 2, -4, p.variant === 'primary' ? '#ffffff' : CYAN),
          },
    XrToggle: { parts: { track: { borderWidth: 1, borderColor: CYAN }, thumb: { borderRadius: 0 } } },
    XrCheckbox: { parts: { box: { borderWidth: 2, borderRadius: 0 } } },
    XrRadioGroup: { parts: { circle: { borderWidth: 2, borderRadius: 0 }, dot: { borderRadius: 0 } } },
    XrSlider: {
      parts: {
        // A block meter: the track and fill are cut into segments.
        track: { height: 16, borderWidth: 0, panelMaterialClass: 'segments', backgroundColor: 'rgba(63, 242, 255, 0.18)' },
        fill: { panelMaterialClass: 'segments', backgroundColor: CYAN },
        thumb: { width: 8, height: 40, borderRadius: 0, borderWidth: 0, backgroundColor: AMBER },
      },
    },
    XrProgress: {
      parts: {
        track: { height: 14, panelMaterialClass: 'segments', backgroundColor: 'rgba(63, 242, 255, 0.18)' },
        fill: { height: 14, panelMaterialClass: 'segments', backgroundColor: CYAN },
        label: { letterSpacing: 3 },
      },
    },
    XrTabs: { ui: { borderWidth: 1, borderColor: 'rgba(63, 242, 255, 0.4)' }, parts: { label: { letterSpacing: 1.5 }, selected: { panelMaterialClass: 'holo' } } },
    XrTextField: { ui: { borderWidth: 0, borderBottomWidth: 2 } },
    XrSelect: { parts: { trigger: { borderWidth: 0, borderBottomWidth: 2 }, popup: { panelMaterialClass: 'holo', borderWidth: 1, borderColor: CYAN } } },
    XrKeyboard: { parts: { key: { borderWidth: 1, borderColor: 'rgba(63, 242, 255, 0.35)' } } },
    XrTooltip: { parts: { bubble: { panelMaterialClass: 'holo', borderWidth: 1, borderColor: CYAN }, label: { letterSpacing: 2 } } },
    XrWindow: { parts: { bar: { backgroundColor: CYAN, borderRadius: 0 } } },
  },
})

// ---------------------------------------------------------------- Riso Print

const PAPER = '#f4eedf'
const INK = '#1d1a2f'
const PINK = '#ff48b0'
const BLUE = '#0078bf'
const YELLOW = '#ffe800'

/**
 * A second ink layer printed a little off: the same shape in another
 * colour, drifting as if the drum slipped. Under a root panel it is a solid
 * plate; over a button it is translucent, so the inks overprint as on a
 * real risograph (pink under blue turns violet).
 */
const misprint = (color: string, offset: number, radius: number, layer: Decor['layer'], opacity = 1): Decor => ({
  layer,
  ui: { positionTop: offset, positionLeft: offset, width: '100%', height: '100%', borderRadius: radius, backgroundColor: color, opacity, panelMaterialClass: 'grain' },
  animate: [
    { property: 'transformTranslateX', from: -2, to: 2, period: 3.3 },
    { property: 'transformTranslateY', from: 2, to: -1, period: 4.1 },
  ],
})

/** A round yellow sticker stuck over the corner, its text slowly turning. */
const sticker: Decor[] = [
  { ui: { positionTop: -46, positionRight: -40, width: 104, height: 104, borderRadius: 52, backgroundColor: YELLOW, borderWidth: 3, borderColor: INK } },
  {
    text: 'NEW!',
    ui: { positionTop: -46, positionRight: -40, width: 104, height: 104, fontSize: 28, fontWeight: 'bold', color: INK, textAlign: 'center', verticalAlign: 'center' },
    animate: [{ property: 'transformRotateZ', from: -14, to: 14, period: 2.2 }],
  },
]

/**
 * Riso Print: a zine printed on a risograph. Warm paper with living grain,
 * fluorescent pink and blue inks printed slightly off register, huge heavy
 * type, a sticker slapped on, panels that unfold like a page.
 */
export const risoTheme: ThemeTokens = defineTheme(lightTheme, {
  name: 'riso',
  colors: {
    surface: PAPER,
    surfaceRaised: '#fffaf0',
    surfaceSunken: '#e9e0c9',
    border: INK,
    text: INK,
    textMuted: '#4f4a63',
    primary: PINK,
    primaryHover: '#ff6cc0',
    primaryActive: '#f0309e',
    onPrimary: INK,
    secondary: '#ffffff',
    secondaryHover: '#fff4fa',
    secondaryActive: '#ffe1f2',
    onSecondary: INK,
    ghostHover: 'rgba(0, 120, 191, 0.1)',
    ghostActive: 'rgba(0, 120, 191, 0.2)',
    danger: '#c0102a',
    focusRing: BLUE,
    disabled: '#e6decb',
    onDisabled: '#8d8573',
    scrim: 'rgba(29, 26, 47, 0.35)',
  },
  radius: { sm: 4, md: 999, lg: 0, full: 999 },
  typography: {
    caption: { fontSize: 14, lineHeight: 1.35, fontWeight: 'medium' },
    body: { fontSize: 19, lineHeight: 1.4, fontWeight: 'medium' },
    label: { fontSize: 18, lineHeight: 1.1, fontWeight: 'bold' },
    title: { fontSize: 34, lineHeight: 1.0, fontWeight: 'bold' },
    headline: { fontSize: 52, lineHeight: 0.95, fontWeight: 'bold' },
  },
  motion: { enter: 'unfold', duration: 800 },
  interaction: { pressDepth: 10 },
  components: {
    XrPanel: (p) =>
      p.variant === 'surface'
        ? { ui: { panelMaterialClass: 'grain', borderWidth: 0 }, decor: [misprint(BLUE, 14, 0, 'behind'), ...sticker] }
        : { ui: { borderWidth: 3, borderColor: INK, panelMaterialClass: 'grain' } },
    XrText: (p) => (isHeading(p) ? { ui: { letterSpacing: -2 } } : {}),
    XrButton: (p) =>
      plain(p)
        ? {}
        : {
            ui: { borderWidth: 3, borderColor: INK, panelMaterialClass: 'grain' },
            decor: [misprint(p.variant === 'primary' ? BLUE : PINK, 6, 999, 'front', 0.45)],
          },
    XrToggle: { parts: { track: { borderWidth: 3, borderColor: INK }, thumb: { backgroundColor: YELLOW, borderWidth: 3, borderColor: INK } } },
    XrCheckbox: { parts: { box: { borderWidth: 3 } } },
    XrRadioGroup: { parts: { circle: { borderWidth: 3 }, dot: { backgroundColor: PINK } } },
    XrSlider: {
      parts: {
        track: { height: 20, borderWidth: 3, borderColor: INK, borderRadius: 999, backgroundColor: '#ffffff' },
        fill: { backgroundColor: PINK, panelMaterialClass: 'grain' },
        thumb: { width: 38, height: 38, borderWidth: 3, borderColor: INK, backgroundColor: YELLOW },
      },
    },
    XrProgress: { parts: { track: { height: 18, borderWidth: 3, borderColor: INK, backgroundColor: '#ffffff' }, fill: { height: 12, backgroundColor: BLUE } } },
    XrTabs: { ui: { borderWidth: 3, borderColor: INK }, parts: { selected: { backgroundColor: YELLOW, borderWidth: 3, borderColor: INK } } },
    XrTextField: { ui: { borderWidth: 3, borderRadius: 4 } },
    XrSelect: { parts: { trigger: { borderWidth: 3, borderRadius: 4 }, popup: { borderWidth: 3, borderColor: INK, borderRadius: 4, panelMaterialClass: 'grain' } } },
    XrKeyboard: { parts: { key: { borderWidth: 2, borderColor: INK, borderRadius: 4 } } },
    XrTooltip: { parts: { bubble: { borderWidth: 3, borderColor: INK, backgroundColor: YELLOW, borderRadius: 4 } } },
    XrWindow: { parts: { bar: { backgroundColor: INK } } },
  },
})

/** The three presets, by name, for a switcher. */
export const themePresets = { aurora: auroraTheme, holo: holoTheme, riso: risoTheme } as const
