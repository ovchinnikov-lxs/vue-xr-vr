/**
 * Design tokens for spatial UI.
 *
 * All lengths are in "dmm" (distance-independent millimetres): 1 dmm is 1 mm
 * seen from 1 m away. A panel placed twice as far is scaled twice as large,
 * so it keeps the same angular size. uikit lengths are pixels, so we map
 * 1px = 1dmm and set `pixelSize` from the panel distance (see `pixelSizeAt`).
 */

export type ColorToken = string

export interface ColorTokens {
  surface: ColorToken
  surfaceRaised: ColorToken
  surfaceSunken: ColorToken
  border: ColorToken
  text: ColorToken
  textMuted: ColorToken
  primary: ColorToken
  primaryHover: ColorToken
  primaryActive: ColorToken
  onPrimary: ColorToken
  secondary: ColorToken
  secondaryHover: ColorToken
  secondaryActive: ColorToken
  onSecondary: ColorToken
  ghostHover: ColorToken
  ghostActive: ColorToken
  danger: ColorToken
  /** Good news: a saved change, a finished task (notifications). Falls back to `primary`. */
  success?: ColorToken
  /** Needs attention but nothing failed (notifications). Falls back to `danger`. */
  warning?: ColorToken
  focusRing: ColorToken
  disabled: ColorToken
  onDisabled: ColorToken
  /** Dims what is behind a modal (XrDialog's backdrop). */
  scrim: ColorToken
}

export interface TypeStyle {
  fontSize: number
  lineHeight: number
  fontWeight: 'normal' | 'medium' | 'semi-bold' | 'bold'
}

export interface ThemeTokens {
  name: string
  colors: ColorTokens
  /** Corner radii in dmm. */
  radius: { sm: number; md: number; lg: number; full: number }
  /** Spacing scale in dmm, index = step. */
  space: readonly number[]
  typography: { caption: TypeStyle; body: TypeStyle; label: TypeStyle; title: TypeStyle; headline: TypeStyle }
  /**
   * Interaction ergonomics. Targets smaller than `minTarget` are hard to hit
   * with a ray at arm's length and nearly impossible to poke with a finger.
   */
  interaction: {
    minTarget: number
    /** How far (dmm) a pressed control sinks back, gives feedback to poke input. */
    pressDepth: number
    hoverScale: number
  }
  /** Default distance (m) at which panels are designed to be read. */
  viewingDistance: number
  /**
   * Per-component styles: raw uikit properties for a component's outer
   * element (`ui`) and its named parts (`parts`), merged under what each
   * instance passes. With colours, radii and type above, this makes a theme a
   * whole design system: borders, shapes, depth, letter spacing.
   */
  components?: ComponentStyles
  /** How UI moves: the entrance of windows and panels as they appear. */
  motion?: MotionTokens
}

/** Motion of a theme. */
export interface MotionTokens {
  /**
   * How a root panel, window or dialog appears: `rise` (fades in, floats up),
   * `unfold` (opens from a line), `glitch` (flickers in, jittering), or `none`.
   */
  enter?: 'none' | 'rise' | 'unfold' | 'glitch'
  /** Length of the entrance, ms. */
  duration?: number
}

/** The named inner parts of each component, as its `parts` prop takes them. */
export interface ComponentParts {
  XrPanel: never
  XrBox: never
  XrText: never
  XrIcon: never
  XrButton: 'label' | 'icon'
  XrToggle: 'track' | 'thumb' | 'label'
  XrCheckbox: 'box' | 'mark' | 'label'
  XrRadioGroup: 'option' | 'circle' | 'dot' | 'label' | 'description'
  XrSlider: 'track' | 'fill' | 'thumb'
  XrProgress: 'label' | 'value' | 'track' | 'fill' | 'ring' | 'dot'
  XrTabs: 'tab' | 'selected' | 'label'
  XrList: never
  XrListItem: 'label' | 'description'
  XrVirtualList: never
  XrTable: 'header' | 'headerCell' | 'row' | 'cell'
  XrSelect: 'trigger' | 'value' | 'chevron' | 'popup' | 'option'
  XrTooltip: 'bubble' | 'label'
  XrTextField: 'input'
  XrNumberInput: 'decrement' | 'increment' | 'field' | 'suffix'
  XrKeyboard: 'key' | 'accent' | 'label'
  XrWindow: 'handle' | 'bar' | 'close' | 'inactive'
  XrDialog: 'header' | 'title' | 'close' | 'actions'
  XrSessionMenu: 'hint' | 'stay' | 'exit'
  XrExitButton: never
  XrToaster: 'toast' | 'icon' | 'title' | 'text' | 'action' | 'close'
  XrNotificationCenter: 'header' | 'badge' | 'item' | 'empty'
  XrOrnament: never
  XrPopover: 'popover'
  XrMediaPlayer: 'picture' | 'overlay' | 'bar' | 'button' | 'time' | 'seek' | 'track' | 'buffered' | 'fill' | 'thumb' | 'volume'
}

/** A component that takes styles from the theme. */
export type XrComponentName = keyof ComponentParts

/** Raw uikit properties: a plain object, as a component's `ui` prop takes it. */
export type UiProps = Record<string, unknown>

/** A property that loops between two values. */
export interface DecorAnimation {
  /** A numeric uikit property: `opacity`, `transformRotateZ`, `positionLeft`, `transformScale`... */
  property: string
  /** Value at the start of a loop. */
  from: number
  /** Value at the middle (`sine`), the end (`linear`) or the first half (`blink`) of a loop. */
  to: number
  /** Seconds for one loop. */
  period: number
  /** `sine` (there and back, smooth), `linear` (from `from` to `to`, then jumps back: spins, sweeps), `blink` (`to` for the first half of a period, `from` for the second). */
  ease?: 'sine' | 'linear' | 'blink'
  /** Fraction of a period to start at, 0..1: staggers decor using one animation. */
  offset?: number
  /** `%` animates a percentage (`positionTop` from 0% to 100%: a line sweeping down). */
  unit?: '%'
}

/**
 * An ornament a theme adds to a component: corner brackets, a glow behind
 * it, a sticker, a label. Placed absolutely in the component's box (give
 * `positionTop` / `positionLeft` / ... in `ui`), never takes pointer
 * events, can loop an animation.
 */
export interface Decor {
  /** Raw uikit properties of the ornament. */
  ui: UiProps
  /** Makes it a text instead of a box. */
  text?: string
  /**
   * `front` (default) draws it over the component's background; an ornament
   * using the component's own panel shader stays under its content.
   * `behind` draws it under the whole layout root (a shadow, a second ink
   * plate): for root panels and windows, since a nested one would hide
   * under the panel it sits on.
   */
  layer?: 'front' | 'behind'
  /** Properties to loop. Reduced motion holds them still. */
  animate?: DecorAnimation[]
}

/** What a theme gives one component: its `ui`, its `parts` and ornaments. */
export interface ComponentStyle<Part extends string = string> {
  ui?: UiProps
  parts?: Partial<Record<Part, UiProps>>
  decor?: Decor[]
}

/**
 * Styles per component: an object, or a function of the instance's props
 * for styles that depend on them (`variant`, `size`, `selected`...).
 */
export type ComponentStyles = {
  [Name in XrComponentName]?: ComponentStyle<ComponentParts[Name]> | ((props: Readonly<Record<string, unknown>>) => ComponentStyle<ComponentParts[Name]>)
}

const space = [0, 4, 8, 12, 16, 24, 32, 48, 64] as const

const typography: ThemeTokens['typography'] = {
  caption: { fontSize: 14, lineHeight: 1.4, fontWeight: 'normal' },
  body: { fontSize: 18, lineHeight: 1.45, fontWeight: 'normal' },
  label: { fontSize: 18, lineHeight: 1.2, fontWeight: 'medium' },
  title: { fontSize: 24, lineHeight: 1.25, fontWeight: 'semi-bold' },
  headline: { fontSize: 32, lineHeight: 1.2, fontWeight: 'bold' },
}

const radius = { sm: 8, md: 16, lg: 24, full: 999 }

const interaction = { minTarget: 48, pressDepth: 4, hoverScale: 1.03 }

export const darkTheme: ThemeTokens = {
  name: 'dark',
  colors: {
    surface: '#181a20',
    surfaceRaised: '#2a2d36',
    surfaceSunken: '#14161b',
    border: 'rgba(255, 255, 255, 0.12)',
    text: '#f2f4f8',
    textMuted: '#a3a9b8',
    // White label text on all three at 4.5:1 or more (WCAG AA for 18 dmm text).
    primary: '#3d6cf2',
    primaryHover: '#3864e8',
    primaryActive: '#2f58d4',
    onPrimary: '#ffffff',
    secondary: '#353945',
    secondaryHover: '#424754',
    secondaryActive: '#2c2f39',
    onSecondary: '#f2f4f8',
    ghostHover: 'rgba(255, 255, 255, 0.08)',
    ghostActive: 'rgba(255, 255, 255, 0.14)',
    danger: '#ff5a5f',
    success: '#3ccf7a',
    warning: '#f5b23d',
    focusRing: '#9db5ff',
    disabled: '#2a2d36',
    onDisabled: '#6b7080',
    scrim: 'rgba(0, 0, 0, 0.55)',
  },
  radius,
  space,
  typography,
  interaction,
  viewingDistance: 1,
}

export const lightTheme: ThemeTokens = {
  ...darkTheme,
  name: 'light',
  colors: {
    surface: 'rgba(248, 249, 252, 0.94)',
    surfaceRaised: '#ffffff',
    surfaceSunken: '#e8ebf1',
    border: 'rgba(15, 20, 30, 0.12)',
    text: '#151820',
    textMuted: '#5b6272',
    primary: '#2f5ff0',
    primaryHover: '#2a54d6',
    primaryActive: '#244bc4',
    onPrimary: '#ffffff',
    secondary: '#e3e7ef',
    secondaryHover: '#d6dbe6',
    secondaryActive: '#c9cfdc',
    onSecondary: '#151820',
    ghostHover: 'rgba(15, 20, 30, 0.06)',
    ghostActive: 'rgba(15, 20, 30, 0.12)',
    danger: '#cf353c',
    success: '#1f9d55',
    warning: '#b7791f',
    focusRing: '#2f5ff0',
    disabled: '#e3e7ef',
    onDisabled: '#9aa1b0',
    scrim: 'rgba(10, 12, 18, 0.35)',
  },
}

/** World units (metres) per dmm for a panel `distance` metres away. */
export function pixelSizeAt(distance: number): number {
  return 0.001 * distance
}

/** Shallow-merge overrides into a theme, one level deep per group. */
export function defineTheme(
  base: ThemeTokens,
  overrides: DeepPartial<Omit<ThemeTokens, 'components' | 'motion'>> & { name: string; components?: ComponentStyles; motion?: MotionTokens },
): ThemeTokens {
  return {
    ...base,
    ...overrides,
    components: { ...base.components, ...overrides.components },
    motion: { ...base.motion, ...overrides.motion },
    colors: { ...base.colors, ...overrides.colors },
    radius: { ...base.radius, ...overrides.radius },
    typography: { ...base.typography, ...overrides.typography } as ThemeTokens['typography'],
    interaction: { ...base.interaction, ...overrides.interaction },
    space: (overrides.space as readonly number[] | undefined) ?? base.space,
  }
}

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] }

type Rgb = [number, number, number]

function parseHex(color: string): Rgb {
  const hex = color.trim().replace(/^#/, '')
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`[vue-xr-ui] Expected a hex color like #4f7cff, got "${color}".`)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb
}

const toHex = (rgb: Rgb) => '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')

/** Mixes `color` toward `target` by `amount` (0..1), in sRGB. */
function mix(color: Rgb, target: Rgb, amount: number): Rgb {
  return color.map((v, i) => v + (target[i]! - v) * amount) as Rgb
}

/** WCAG relative luminance. */
function luminance([r, g, b]: Rgb): number {
  const channel = (v: number) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG contrast ratio of two hex colors, 1..21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(parseHex(a)), luminance(parseHex(b))].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

/**
 * A theme with its accent colour replaced, derived from one hex value:
 * hover is a little lighter, pressed a little darker, the text on it is
 * white or near-black, and the focus ring is a
 * light tint on dark themes.
 *
 * ```ts
 * const theme = withAccent(darkTheme, '#22c55e')
 * ```
 */
export function withAccent(theme: ThemeTokens, accent: string): ThemeTokens {
  const base = parseHex(accent)
  const primary = toHex(base)
  // White when it reaches 4.5:1 (WCAG AA for label-size text), else
  // whichever of white and near-black reads better.
  const white = contrastRatio(primary, '#ffffff')
  const onPrimary = white >= 4.5 || white >= contrastRatio(primary, '#111318') ? '#ffffff' : '#111318'
  // Hover and pressed move away from the text colour, so they never read worse than the accent itself.
  const away = onPrimary === '#ffffff' ? BLACK : WHITE
  const isDark = luminance(parseHex(theme.colors.text.startsWith('#') ? theme.colors.text : '#ffffff')) > 0.5
  return {
    ...theme,
    colors: {
      ...theme.colors,
      primary,
      primaryHover: toHex(mix(base, away, 0.1)),
      primaryActive: toHex(mix(base, away, 0.2)),
      onPrimary,
      focusRing: isDark ? toHex(mix(base, WHITE, 0.45)) : primary,
    },
  }
}
