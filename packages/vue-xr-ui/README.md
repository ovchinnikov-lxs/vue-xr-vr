<div align="center">

# vue-xr-ui

**Vue components for VR and mixed-reality interfaces on the web.**

Write spatial UI the way you write a Vue app: components, props, events,
design tokens. Runs in the Meta Quest 3 browser, in PC VR and on a regular
screen with a mouse.

[![npm](https://img.shields.io/npm/v/vue-xr-ui?color=4f7cff&label=npm)](https://www.npmjs.com/package/vue-xr-ui)
[![npm downloads](https://img.shields.io/npm/dm/vue-xr-ui?color=4f7cff)](https://www.npmjs.com/package/vue-xr-ui)
[![types](https://img.shields.io/npm/types/vue-xr-ui)](https://www.npmjs.com/package/vue-xr-ui)
[![bundle size](https://img.shields.io/bundlephobia/minzip/vue-xr-ui?label=min%2Bgzip)](https://bundlephobia.com/package/vue-xr-ui)
[![CI](https://github.com/ovchinnikov-lxs/vue-xr-vr/actions/workflows/ci.yml/badge.svg)](https://github.com/ovchinnikov-lxs/vue-xr-vr/actions/workflows/ci.yml)
[![coverage](https://codecov.io/gh/ovchinnikov-lxs/vue-xr-vr/graph/badge.svg)](https://codecov.io/gh/ovchinnikov-lxs/vue-xr-vr)
[![license](https://img.shields.io/npm/l/vue-xr-ui)](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/LICENSE)

[**Docs**](https://vue-xr-ui.vercel.app) · [**Demo: MR home dashboard**](https://vue-xr-ui-home.vercel.app) · [**Playground**](https://vue-xr-vr.vercel.app) (open it in the Quest browser) · [npm](https://www.npmjs.com/package/vue-xr-ui) · [Changelog](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/packages/vue-xr-ui/CHANGELOG.md) · [Roadmap](https://github.com/ovchinnikov-lxs/vue-xr-vr/milestones)

</div>

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/ovchinnikov-lxs/vue-xr-vr/main/.github/assets/controller-rays.jpg" alt="Controller rays pointing at a panel in VR"></td>
    <td><img src="https://raw.githubusercontent.com/ovchinnikov-lxs/vue-xr-vr/main/.github/assets/hand-poke.jpg" alt="A fingertip poking a toggle"></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/ovchinnikov-lxs/vue-xr-vr/main/.github/assets/keyboard.jpg" alt="On-screen keyboard with a Cyrillic layout, typed with hands"></td>
    <td><img src="https://raw.githubusercontent.com/ovchinnikov-lxs/vue-xr-vr/main/.github/assets/theme.jpg" alt="Light theme with a green accent"></td>
  </tr>
</table>

```vue
<XrPanel :position="[0, 1.45, -1]" :width="440">
  <XrText variant="headline">Hello, XR</XrText>
  <XrButton @click="count++">Clicked {{ count }} times</XrButton>
</XrPanel>
```

## Features

- **One `click` for every input**: mouse, controller ray, hand pinch, and a
  fingertip poke. A press counts on release, however long it is held.
- **Real layout and text**: flexbox (yoga) and crisp MSDF text from
  `@pmndrs/uikit`; a whole panel is a few draw calls.
- **Comfortable by default**: sizes in dmm, so text reads the same at any
  distance; targets big enough to poke.
- **Controls you need in a headset**: windows you grab and move, lists you
  scroll with a finger, an on-screen keyboard with 6 languages and voice input.
- **Themes**: dark and light, an accent from one colour, a theme per subtree.
- **Your own design language**: a theme can restyle every component down to its parts, with your own animated panel shaders, ornaments and entrance motion.
- **Tested like a user**: 100+ end-to-end tests drive every control with the
  mouse, controller rays and hands in an emulated Quest 3 on every push.
- **TypeScript**, tree-shakeable ES modules, Vue 3.5+, three.js, TresJS 5.

## Install

```bash
pnpm add vue-xr-ui @tresjs/core three
# or: npm i vue-xr-ui @tresjs/core three
```

```ts
// main.ts
import { createApp } from 'vue'
import { createXrUi, darkTheme } from 'vue-xr-ui'
import App from './App.vue'

createApp(App).use(createXrUi({ theme: darkTheme })).mount('#app')
```

```ts
// vite.config.ts: TresJS elements are custom elements to Vue
import vue from '@vitejs/plugin-vue'
import { templateCompilerOptions } from '@tresjs/core'

export default { plugins: [vue({ ...templateCompilerOptions })] }
```

```vue
<!-- App.vue -->
<script setup lang="ts">
import { ref } from 'vue'
import { TresCanvas } from '@tresjs/core'
import { XrButton, XrEnterButton, XrPanel, XrScene, XrText } from 'vue-xr-ui'

const count = ref(0)
</script>

<template>
  <TresCanvas window-size>
    <TresPerspectiveCamera :position="[0, 1.5, 0.1]" :look-at="[0, 1.4, -1]" />
    <XrScene>
      <XrPanel :position="[0, 1.45, -1]" :width="440">
        <XrText variant="headline">Hello, XR</XrText>
        <XrButton @click="count++">Clicked {{ count }} times</XrButton>
      </XrPanel>
    </XrScene>
  </TresCanvas>
  <XrEnterButton mode="vr" />
</template>
```

Full guide: [Getting started](https://vue-xr-ui.vercel.app/guide/getting-started).

## Components

| Component | Purpose |
| --- | --- |
| `<XrScene>` | Put inside `<TresCanvas>`. Owns the XR session, input and frame loop. |
| `<XrPanel>` | Floating surface, flex container with theme background. |
| `<XrWindow>` | A panel with a handle bar: grab it with a ray, a pinch or the mouse to move it; it turns to face you. `v-model:position`. `snap`: sticks to walls and tables in passthrough; `anchor="name"`: remembers where it was put, across sessions. |
| `<XrDialog>` | A modal panel that opens in front of the viewer over a backdrop that dims and blocks what is behind; closes on ×, Escape or a press outside. `v-model:open`. |
| `<XrBox>` | Transparent flex container (the `<div>`). |
| `<XrText>` | Text in the theme's type scale. |
| `<XrButton>` | `primary` / `secondary` / `ghost`, `sm` / `md` / `lg`, `disabled`, `icon` (icon-only buttons are round), `angular-size` (same size in view at any distance). |
| `<XrIcon>` | A [Lucide](https://lucide.dev) icon node (`import { Heart } from 'lucide'`) or an SVG string, in the surrounding text colour. Outlines are triangulated, so Lucide works. |
| `<XrToggle>` | On/off switch with a label, `v-model`. |
| `<XrCheckbox>` | Checkbox with a label, `v-model`, `indeterminate`. |
| `<XrRadioGroup>` | One of a few options, all shown: `v-model`, `options` as strings or `{ label, value, description, disabled }`, `direction`. |
| `<XrSlider>` | Number in a range, `v-model`, `min` / `max` / `step`. Drag with a ray or slide a fingertip along it. |
| `<XrProgress>` | Progress bar (`value` / `max`, `label`, `showValue`), `indeterminate` sweep, or `variant="spinner"`. Animates in the headset. |
| `<XrTabs>` | Segmented tabs, `v-model`. Switches a value; show the content with `v-if`. |
| `<XrList>` / `<XrListItem>` | Scrolling list (drag with a ray or finger, mouse wheel); items have label, description, `selected`. A drag never selects. |
| `<XrSelect>` | Dropdown, `v-model`. `options` as strings or `{ label, value, description, disabled }`, `placeholder`, `placement`, `maxHeight`. The list floats over the content around it and closes on a choice, the field, Escape or a press outside. |
| `<XrTooltip>` | Hint shown while a ray, fingertip or mouse hovers what it wraps. |
| `<XrTextField>` | Single-line text input, `v-model`, `placeholder`, `type="password"`. Real caret: tap where to type. Physical keyboard works on desktop. Enter emits `submit`. |
| `<XrNumberInput>` | Number with − / + (held: repeats) and a field, `v-model`, `min` / `max` / `step` / `precision`, `suffix`. Typed text is clamped on Enter or blur. |
| `<XrKeyboard>` | On-screen keyboard. `layouts`: built-in `en` `ru` `uk` `de` `fr` `es` and/or your own (`{ label, name, locale, rows }`), `v-model:layout`, `digits`, `symbols` (?123 page), `spaceLabel`, `keySize`, `enterLabel`, `voice`. Shift (double tap for caps lock), held Backspace repeats. Types into the last focused `<XrTextField>`, or edits its own `v-model`. |
| `<XrFollow>` | Keeps content in view: sits in front of the viewer, lazily follows turns (`angle`, `distance`, `height`), faces you; `active` pins it. |
| `<XrBillboard>` | Turns content to face the viewer, upright (`axis="y"`) or fully. |
| `<XrAnchor>` | Keeps content at a spot in the room across sessions and reloads (persistent WebXR anchors on Quest): `id`, slot `place()` / `forget()`. `useXrAnchor(id)` in code. |
| `<XrHandMenu>` | A menu above the palm when you turn it toward your face (tracked hands); poke it with the other hand. `hand`, `angle`, `offset`, `open` / `close`. |
| `<XrPlanes>` | Draws the walls, tables and floor the headset found (plane detection), filtered by `labels`. `useXrPlanes()` gives the planes. |
| `<XrThemeProvider>` | A theme for everything inside it: `theme` and/or `accent`. |
| `<XrEnterButton>` | DOM button to enter/exit VR or AR. |
| `<XrExitButton>` | Button in the scene that ends the session (shown only in one); works with hands alone. |
| `<XrSessionMenu>` | A palm pinch (left hand) asks "Leave VR?" with Stay / Exit. `hand`, `gesture`, `v-model:open`. |

Every control takes the same input: mouse, controller ray, hand pinch ray and
a fingertip poke. A press counts on release however long it is held, and a
control keeps the pointer until release (like DOM pointer capture).

Composables: `useXr()` (session state, `enterVR`, `enterAR`, `exit`),
`useXrFrame(cb)` (per-frame callback that also runs inside the headset),
`useXrTheme()` (read or switch the theme), `useXrReducedMotion()`,
`useXrPlanes()`, `useXrAnchor(id)`.

Your own look: every component takes `ui` (raw uikit properties) and,
where it has inner parts, `parts` (`<XrSlider :parts="{ thumb: { width: 14 } }">`).
For a different shape altogether, the headless composables keep the
behaviour (all inputs, capture, Tab and the focus ring) and leave the
drawing to you: `useXrCheckbox`, `useXrSlider`, `useXrSelect`,
`useXrPress`, `useXrFocusable`. See
[Build your own look](https://vue-xr-ui.vercel.app/guide/custom-look).

Themes: `darkTheme`, `lightTheme`, `defineTheme(base, overrides)`, and
`withAccent(theme, '#22c55e')`, which derives hover, pressed, text-on-accent
(by contrast) and focus colours from one hex value.

Your own design language: a theme's `components` gives each component its own `ui` and
`parts`, a panel shader of your own (`defineXrPanelEffect`, then
`panelMaterialClass: '<name>'`), animated ornaments (`decor`) and an entrance
(`motion`), so one theme object changes the whole design language, not only
colours. Three example looks built only that way (sample code in the
playground, not part of the package) are live in
[Your own design language](https://vue-xr-ui.vercel.app/guide/design-systems).

<img src="https://raw.githubusercontent.com/ovchinnikov-lxs/vue-xr-vr/main/.github/assets/design-systems.jpg" alt="The same components under three example themes built with vue-xr-ui: Liquid Aurora, Holo HUD and Riso Print">

Voice input: `<XrKeyboard>` has a microphone key that dictates in the active
layout's language. By default it uses the browser's Web Speech API and hides
the key where there is none; `:voice="recordingRecognizer(transcribe)"` records
the microphone and sends the audio to your own speech to text (a Whisper
endpoint, a cloud service) instead, and `:voice="false"` turns it off.

Text renders in Inter with Latin (incl. French, German, Spanish letters) and Cyrillic (Russian, Ukrainian) (uikit's bundled fonts are
Latin only). Each weight loads on first use, about 250 KB.

Every component has a page with a live demo and its API in the
[docs](https://vue-xr-ui.vercel.app/components/).

## Devices

| Where | Status |
| --- | --- |
| Meta Quest 3 / 3S browser, VR and passthrough | Main target, tested by hand |
| PC VR (Chrome / Edge + SteamVR or Quest Link) | Works through WebXR |
| Desktop browser, mouse | Works, no headset needed |
| Emulated Quest 3 (IWER) on localhost | Opt-in: `createXrEmulator()` from `vue-xr-ui/emulator`; used in CI |

WebXR needs HTTPS outside `localhost`.

## Packages

| Package | |
| --- | --- |
| [`vue-xr-ui`](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/packages/vue-xr-ui) | [![npm](https://img.shields.io/npm/v/vue-xr-ui?label=)](https://www.npmjs.com/package/vue-xr-ui) Components and composables. |
| [`@vue-xr-ui/tokens`](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/packages/tokens) | [![npm](https://img.shields.io/npm/v/@vue-xr-ui/tokens?label=)](https://www.npmjs.com/package/@vue-xr-ui/tokens) Framework-agnostic design tokens and themes. |
| [`playground`](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/playground) | Component playground and e2e target, deployed to https://vue-xr-vr.vercel.app. |
| [`home-dashboard`](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/home-dashboard) | The demo app: an MR smart-home dashboard (Home Assistant or a demo home), deployed to https://vue-xr-ui-home.vercel.app. |
| [`docs`](https://github.com/ovchinnikov-lxs/vue-xr-vr/tree/main/apps/docs) | Documentation site (VitePress), deployed to https://vue-xr-ui.vercel.app. |

## Development

See the [repository](https://github.com/ovchinnikov-lxs/vue-xr-vr) for the playground, tests and how to contribute.

## Architecture in one picture

```
Vue app (DOM)                     <XrEnterButton>, useXr()
  └─ createXrUi() plugin          app-wide XR controller + theme
      └─ <TresCanvas>             TresJS: Vue renderer for three.js
          └─ <XrScene>            @pmndrs/xr store, XR-safe frame loop
              └─ <XrPanel>        @pmndrs/uikit root: yoga flexbox, MSDF text
                  ├─ <XrText>
                  └─ <XrButton>
```

- **Layout** is [`@pmndrs/uikit`](https://github.com/pmndrs/uikit):
  yoga flexbox, MSDF text, instanced panels (a whole UI is a few draw calls).
- **Input** is [`@pmndrs/xr`](https://github.com/pmndrs/xr) and its pointer
  events: rays, grab, touch (poke), all as DOM-like pointer events.
- **Rendering** is [TresJS](https://tresjs.org) and three.js.
- **Units** are dmm (1 mm seen from 1 m). A panel at 2 m is scaled 2x so
  it reads the same. Tokens are in dmm, so `fontSize: 18` means 18 dmm.

## Roadmap

0.1 Foundation → 0.2 Components → 0.3 Docs site → 0.4 Mixed reality →
0.5 Demo app → 1.0 Release (stable API, semver from here) → 1.x. The plan
lives in
[`.github/roadmap.yml`](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/.github/roadmap.yml) and on the
[milestones](https://github.com/ovchinnikov-lxs/vue-xr-vr/milestones) and the [project board](https://github.com/users/ovchinnikov-lxs/projects/4).

## Contributing

Issues and pull requests are welcome: see [CONTRIBUTING.md](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/CONTRIBUTING.md).
Releases follow semver with [changesets](https://github.com/changesets/changesets);
see the [CHANGELOG](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/packages/vue-xr-ui/CHANGELOG.md).

## License

[MIT](https://github.com/ovchinnikov-lxs/vue-xr-vr/blob/main/LICENSE)
