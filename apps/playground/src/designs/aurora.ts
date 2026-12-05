/**
 * Liquid Aurora: a design language built only from a theme.
 *
 * An example of what a theme can do, not part of the library: everything
 * here is public vue-xr-ui API (`defineTheme`, `components` styles,
 * `defineXrPanelEffect`, `decor`, `motion`). Copy it and make it yours.
 */
import { darkTheme, defineTheme, defineXrPanelEffect, type Decor, type ThemeTokens } from 'vue-xr-ui'

type Props = Readonly<Record<string, unknown>>
const isHeading = (p: Props) => p.variant === 'title' || p.variant === 'headline'
const plain = (p: Props) => p.variant === 'ghost' || p.disabled

/** Liquid aurora: slow flowing colour bands inside, an iridescent rim that shifts as you move. */
defineXrPanelEffect(
  'aurora',
  `
  vec3 w = vEffectWorld;
  float t = uTime * 0.25;
  float a = sin(w.x * 2.6 + t * 1.3 + sin(w.y * 3.1 - t * 1.7) * 1.4) * 0.5 + 0.5;
  float b = sin(w.y * 3.7 - t * 1.1 + cos(w.x * 2.2 + t * 0.8) * 1.2) * 0.5 + 0.5;
  vec3 aurora = mix(vec3(0.0, 0.55, 0.55), vec3(0.32, 0.16, 0.78), a);
  aurora = mix(aurora, vec3(0.78, 0.18, 0.52), b * b * 0.6);
  vec3 view = normalize(vEffectView);
  float shimmer = dot(view.xy, vec2(2.2, 1.6)) + (w.x + w.y) * 0.8 + uTime * 0.12;
  vec3 rim = xrHue(shimmer) * 0.9 + 0.25;
  // Dark enough under the colour for light text to stay readable.
  vec3 inside = mix(outgoingLight, outgoingLight * 0.7 + aurora * 0.38 * (0.55 + 0.45 * a * b), transition);
  outgoingLight = mix(rim, inside, transition);
  `,
)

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
