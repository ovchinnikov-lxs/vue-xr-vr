# Your own design language

The components carry the behaviour (input, focus, states, layout). The look
is data: a theme. vue-xr-ui ships one neutral look, `darkTheme` and
`lightTheme`; any other is yours to build, and a theme reaches far past
colours: the shape of every component and its parts, the light inside the
panels (a shader), ornaments that move, and how panels appear.

To show how far, the scene below is the same set of components, untouched,
under the default theme and three example themes built only with the tools
on this page. The examples are not part of the library: they are sample
code, [in the playground's source](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/playground/src/designs), to read and copy. Pick one at the
top; the playground has the same switcher for every component it shows:
[open it](https://vue-xr-vr.vercel.app).

<LiveDemo demo="design-systems" :height="560" />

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

`panelMaterialClass` in a `ui` or a part takes the name of a panel effect
you registered: a piece of GLSL run on every pixel of the panel, after uikit
has drawn its corners, border and colour. The GPU animates it, nothing runs per frame in
JavaScript. uikit draws the panels of one effect together, so each effect
costs about one draw call per root panel; with reduced motion the shaders
stand still.

Register one with `defineXrPanelEffect` before the theme uses it. The
snippet reads and writes `outgoingLight` (rgb) and `diffuseColor.a`, and can
read `transition` (1 inside, 0 on the border), `vUv` (0..1 across),
`data[3].zw` (the panel's size in dmm), `vEffectWorld` (world position in
metres, so a pattern flows across neighbouring panels), `vEffectView` and
`uTime` (seconds):

```ts
import { defineXrPanelEffect } from 'vue-xr-ui'

// Scanlines, and a bright band sweeping down the panel.
defineXrPanelEffect(
  'scan',
  `
  float lines = 0.82 + 0.18 * sin(vEffectWorld.y * 1100.0);
  float sweep = exp(-pow((fract(vEffectWorld.y * 0.9 - uTime * 0.22) - 0.5) * 18.0, 2.0));
  outgoingLight = outgoingLight * lines + vec3(0.25, 0.95, 1.0) * sweep * 0.22 * transition;
  `,
)

// Cuts a bar into blocks 14 dmm long: a slider or progress becomes a meter.
defineXrPanelEffect('segments', 'if (fract(vUv.x * data[3].z / 14.0) > 0.72) diffuseColor.a = 0.0;')

// theme: components: {
//   XrPanel: { ui: { panelMaterialClass: 'scan' } },
//   XrSlider: { parts: { track: { panelMaterialClass: 'segments' }, fill: { panelMaterialClass: 'segments' } } },
// }
```

A root panel's shader shows from behind too, like its plain plate; nested
ones draw only from the front.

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

## Applying a theme

For the whole app:

```ts
import { createXrUi } from 'vue-xr-ui'
import { myTheme } from './my-theme'
app.use(createXrUi({ theme: myTheme }))
```

Switch at runtime, as the demo above does:

```ts
const theme = useXrTheme()
theme.value = myTheme
```

Or for one part of the scene, with `<XrThemeProvider :theme="myTheme">`.

## How the examples are made

Each is one file of about a hundred lines: a `defineTheme`, its shaders and
its ornaments.

| Example | Look | Made with |
| --- | --- | --- |
| [Liquid Aurora](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/playground/src/designs/aurora.ts) | Night glass with colour flowing inside, iridescent rims, light type, pill controls with rippling rings, panels rise in | A flowing-colour shader on panels, primary buttons and the selected tab; two ring ornaments looping `transformScale` and `opacity`; a halo thumb from a wide translucent border; `motion.enter: 'rise'` |
| [Holo HUD](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/playground/src/designs/holo.ts) | A hologram: no plate edges, corner brackets, scanlines and a sweep, block meters, wide-tracked labels, panels glitch in | A scanline shader with flicker; border-only ornaments as corner brackets and a blinking text tag; the `segments` shader on sliders and progress; square radii; `motion.enter: 'glitch'` |
| [Riso Print](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/playground/src/designs/riso.ts) | A risograph zine: paper grain, pink and blue inks printed off register, huge heavy type, a sticker, panels unfold | A paper-grain shader; an offset ink plate behind root panels (`layer: 'behind'`) and a translucent overprint on buttons, both drifting; a sticker of two ornaments; `motion.enter: 'unfold'` |

## Further than a theme

A theme restyles every instance. For one instance, use its `ui` and
`parts` props; for a control whose shape is different altogether, build it
with `<XrBox>` and the headless composables. All three:
[Build your own look](./custom-look).
