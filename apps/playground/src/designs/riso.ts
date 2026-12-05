/**
 * Riso Print: a design language built only from a theme.
 *
 * An example of what a theme can do, not part of the library: everything
 * here is public vue-xr-ui API (`defineTheme`, `components` styles,
 * `defineXrPanelEffect`, `decor`, `motion`). Copy it and make it yours.
 */
import { lightTheme, defineTheme, defineXrPanelEffect, type Decor, type ThemeTokens } from 'vue-xr-ui'

type Props = Readonly<Record<string, unknown>>
const isHeading = (p: Props) => p.variant === 'title' || p.variant === 'headline'
const plain = (p: Props) => p.variant === 'ghost' || p.disabled

/** Riso paper: living paper grain and a faint halftone of the ink colour. */
defineXrPanelEffect(
  'grain',
  `
  vec3 w = vEffectWorld;
  float frame = floor(uTime * 10.0);
  float g = xrHash(floor(w.xy * 2600.0) + frame * 1.7);
  outgoingLight *= 0.9 + 0.16 * g;
  vec2 cell = fract(w.xy * 380.0) - 0.5;
  float dotMask = smoothstep(0.30, 0.24, length(cell));
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.86, 0.9, 1.0), dotMask * 0.35 * transition);
  `,
)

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
