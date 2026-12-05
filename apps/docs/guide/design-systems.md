# Design systems

The components carry the behaviour (input, focus, states, layout). The look
is data: a theme. The scene below is the same set of components, untouched,
under four themes. Pick one at the top. They differ in more than colour:
each has its own light (a shader in the panels), its own ornaments, shapes
and type, and its own way of appearing.

<LiveDemo demo="design-systems" :height="560" />

Liquid Aurora, Holo HUD and Riso Print ship with the library as `themePresets`. They
are not special: each is a plain `ThemeTokens` object, written with
`defineTheme`, that you can copy and change. The playground has the same
switcher for every component it shows: [open it](https://vue-xr-vr.vercel.app).

## What a theme can change

| Layer | Changes | Example |
| --- | --- | --- |
| `colors` | Every surface, text, accent and state colour | Ink on paper, neon on black |
| `radius` | Corner radii, from square to pill | `{ sm: 0, md: 0, lg: 0, full: 0 }` |
| `typography` | Sizes, line heights and weights per text style | Bold labels |
| `interaction` | Target size, how far a press sinks, hover scale | `pressDepth: 12` for a deep press |
| `components` | Raw uikit properties per component and per part, a panel shader, ornaments | Brackets instead of borders, a segmented slider, a sticker |
| `motion` | How root panels and windows appear | `{ enter: 'glitch', duration: 750 }` |

`components` is what turns a palette into a design system. For each
component it takes `ui` (its outer element) and `parts` (its named inner
parts, the same names as the `parts` prop), merged under what an instance
passes:

```ts
import { darkTheme, defineTheme } from 'vue-xr-ui'

export const hud = defineTheme(darkTheme, {
  name: 'hud',
  colors: { surface: 'rgba(0, 28, 40, 0.7)', primary: '#3ff2ff', onPrimary: '#001a20' },
  radius: { sm: 0, md: 0, lg: 0, full: 0 },
  components: {
    XrPanel: { ui: { borderWidth: 2 } },
    XrSlider: {
      parts: {
        track: { height: 16, panelMaterialClass: 'segments' },
        thumb: { width: 8, height: 40, backgroundColor: '#ffb000' },
      },
    },
  },
})
```

When a style depends on the instance, give a function of its props:

```ts
components: {
  // A hard offset shadow, drawn as thicker right and bottom borders.
  XrButton: (props) => ({
    ui: props.variant === 'ghost' ? {} : { borderWidth: 3, borderRightWidth: 6, borderBottomWidth: 6, borderColor: '#111' },
  }),
  XrText: (props) => (props.variant === 'title' ? { ui: { letterSpacing: 3 } } : {}),
}
```

Order of merging, last wins: the component's own defaults, then the theme's
`components` entry, then the instance's `ui` and `parts`. One level deep, as
with `parts`: a `hover` or `active` you give replaces the component's for
that element, so keep `transformTranslateZ` in an `active` you write (it is
the only feedback a fingertip gets).

Two things to keep in mind when writing one:

- A colour you set wins over the colour the component picks for its state:
  a fixed `borderColor` on a text field or a select trigger hides their
  focused and open outline. Set widths there and let `colors` give the
  colour, and check `props.disabled` in a function style.
- Components are built from other components: a checkbox's box is an
  `<XrBox>`, every label an `<XrText>`, a number input's steppers are
  `<XrButton>`s, a select's list and a dialog's body are `<XrPanel>`s. A
  theme entry for `XrBox` or `XrText` reaches those too, so keep layout
  (padding, sizes) out of those two and style the parts instead.

## Panel shaders

`panelMaterialClass` in a `ui` or a part takes the name of a panel effect: a
piece of GLSL run on every pixel of the panel, after uikit has drawn its
corners, border and colour. The GPU animates it, nothing runs per frame in
JavaScript. uikit draws the panels of one effect together, so each effect
costs about one draw call per root panel; with reduced motion the shaders
stand still.

| Name | What it draws |
| --- | --- |
| `aurora` | Slow colour flowing through the panel, an iridescent rim that shifts as you move |
| `holo` | Scanlines, a bright band sweeping down, a faint grid, glowing edges, flicker |
| `grain` | Living paper grain and a faint halftone |
| `segments` | Cuts a bar into blocks (meters, sliders) |

Register your own with `defineXrPanelEffect`:

```ts
import { defineXrPanelEffect } from 'vue-xr-ui'

// Reads and writes outgoingLight (rgb) and diffuseColor.a; also has
// transition (1 inside, 0 on the border), vUv, vEffectWorld (metres), uTime (s).
defineXrPanelEffect('pulse', 'outgoingLight *= 0.85 + 0.15 * sin(uTime * 3.0);')

// theme: components: { XrPanel: { ui: { panelMaterialClass: 'pulse' } } }
```

## Ornaments

`decor` adds nodes to a component: corner brackets, a ring, a label, a
sticker. Each is placed absolutely in the component's box (`positionTop`,
`positionRight`, ...), never takes pointer events, and can loop numeric
properties:

```ts
components: {
  XrPanel: {
    decor: [
      // A ring that keeps rippling out.
      {
        ui: { positionTop: -4, positionLeft: -4, positionRight: -4, positionBottom: -4, borderWidth: 3, borderColor: '#7cf5e1', borderRadius: 999 },
        animate: [
          { property: 'transformScale', from: 1, to: 1.3, period: 2.4, ease: 'linear' },
          { property: 'opacity', from: 0.9, to: 0, period: 2.4, ease: 'linear' },
        ],
      },
      // A blinking status tag above the top edge.
      {
        text: 'SYS.ONLINE',
        ui: { positionTop: -26, positionRight: 18, fontSize: 12, color: '#ffb000' },
        animate: [{ property: 'opacity', from: 1, to: 0.25, period: 1.4, ease: 'blink' }],
      },
    ],
  },
}
```

`layer: 'behind'` puts an ornament under the whole layout root, for a
shadow or a second plate behind a root panel. Ornaments fade in with their
panel's entrance; with reduced motion (`useXrReducedMotion`) they show but
hold still. Animate transforms and opacity: a size or position (`width`,
`positionTop`, also `unit: '%'`) lays the panel out again every frame.
Components made only of other components (`XrExitButton`, `XrSessionMenu`)
carry no decor of their own: style the `XrButton` or `XrDialog` inside.

## Motion

`motion.enter` is how every root panel, window and dialog appears (each
time a dialog opens): `rise`
(fades in, floats up), `unfold` (opens from a line), `glitch` (flickers in)
or `none`, over `duration` ms. Reduced motion skips it.

## Using one

For the whole app:

```ts
import { createXrUi, themePresets } from 'vue-xr-ui'
app.use(createXrUi({ theme: themePresets.riso }))
```

Switch at runtime, as the demo above does:

```ts
const theme = useXrTheme()
theme.value = themePresets.holo
```

Or for one part of the scene, with `<XrThemeProvider :theme="themePresets.aurora">`.

## The three presets

| Preset | Look | Built with |
| --- | --- | --- |
| `auroraTheme` | Night glass with colour flowing inside, iridescent rims, light type, pill controls with rippling rings, panels rise in | `aurora` shader on panels, buttons and the selected tab; ring `decor` on primary buttons; a glowing orb thumb; `motion.enter: 'rise'` |
| `holoTheme` | A hologram: no plate edges, corner brackets, scanlines and a sweep, block meters, wide-tracked labels, panels glitch in | `holo` shader; bracket, scan-line and status `decor`; `segments` on sliders and progress; square radii; `motion.enter: 'glitch'` |
| `risoTheme` | A risograph zine: paper grain, pink and blue inks printed off register, huge heavy type, a sticker, panels unfold | `grain` shader; an offset ink plate behind panels and an overprint on buttons (`decor`); a turning sticker; `motion.enter: 'unfold'` |

## Further than a theme

A theme restyles every instance. For one instance, use its `ui` and
`parts` props; for a control whose shape is different altogether, build it
with `<XrBox>` and the headless composables. All three:
[Build your own look](./custom-look).
