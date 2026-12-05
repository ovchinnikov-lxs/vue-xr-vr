/**
 * Holo HUD: a design language built only from a theme.
 *
 * An example of what a theme can do, not part of the library: everything
 * here is public vue-xr-ui API (`defineTheme`, `components` styles,
 * `defineXrPanelEffect`, `decor`, `motion`). Copy it and make it yours.
 */
import { darkTheme, defineTheme, defineXrPanelEffect, type Decor, type ThemeTokens } from 'vue-xr-ui'

type Props = Readonly<Record<string, unknown>>
const isHeading = (p: Props) => p.variant === 'title' || p.variant === 'headline'
const plain = (p: Props) => p.variant === 'ghost' || p.disabled

/** Hologram: scanlines, a bright band sweeping down, a faint grid and edge glow, a slight flicker. */
defineXrPanelEffect(
  'holo',
  `
  vec3 w = vEffectWorld;
  vec2 size = data[3].zw;
  float scan = 0.82 + 0.18 * sin(w.y * 1100.0);
  float sweep = exp(-pow((fract(w.y * 0.9 - uTime * 0.22) - 0.5) * 18.0, 2.0));
  vec2 cell = abs(fract(w.xy * 50.0) - 0.5);
  float grid = step(0.47, max(cell.x, cell.y));
  vec2 px = vec2(min(vUv.x, 1.0 - vUv.x) * size.x, min(vUv.y, 1.0 - vUv.y) * size.y);
  float edge = exp(-min(px.x, px.y) * 0.12);
  float flicker = 0.94 + 0.06 * sin(uTime * 41.0) * sin(uTime * 17.0 + w.y * 3.0);
  vec3 cyan = vec3(0.25, 0.95, 1.0);
  outgoingLight = (outgoingLight * scan + cyan * (sweep * 0.22 + grid * 0.06 + edge * 0.35) * transition) * flicker;
  diffuseColor.a = min(1.0, diffuseColor.a * flicker + sweep * 0.15 * transition + edge * 0.25 * transition);
  `,
)

/** Segments: cuts a bar into blocks 14 dmm long, like a HUD meter. */
defineXrPanelEffect(
  'segments',
  `
  float along = vUv.x * data[3].z;
  if (fract(along / 14.0) > 0.72) diffuseColor.a = 0.0;
  `,
)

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
