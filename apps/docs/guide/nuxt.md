# Nuxt

`@vue-xr-ui/nuxt` sets vue-xr-ui up in a Nuxt app with one line: no plugin
file, no Vite config, no imports in your components.

## Install

```bash
pnpm add @vue-xr-ui/nuxt vue-xr-ui @tresjs/core three
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@vue-xr-ui/nuxt'],
})
```

The module and `vue-xr-ui` share one version: install the same one of each.

## Your first panel

Every `Xr*` component, every `useXr*` composable and `TresCanvas` are
auto-imported:

```vue
<!-- app/app.vue -->
<script setup lang="ts">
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

Types come with them: `nuxi typecheck` checks the props of `<XrButton>` like
an imported component.

## What the module does

- **Installs the plugin** (`createXrUi`) with the theme from `nuxt.config`.
- **Auto-imports** the components and composables. It reads them from the
  installed `vue-xr-ui`, so a component added in a newer version is there
  without a module update.
- **Sets up TresJS**: `<TresMesh>` and the other TresJS elements are custom
  elements to Vue's template compiler, and `TresCanvas` renders only in the
  browser. If your app already has `@tresjs/nuxt`, the module leaves TresJS
  to it.
- **Server rendering**: WebGL and WebXR exist only in the browser, so the
  server sends a placeholder for the canvas and the whole scene in it. The
  page around it, `<XrEnterButton>` and `<XrExitButton>` are server-rendered
  as usual.

## Options

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@vue-xr-ui/nuxt'],
  xrUi: {
    theme: 'light',
    reducedMotion: true,
  },
})
```

| Option | Default | What it does |
| --- | --- | --- |
| `theme` | `'dark'` | The app-wide theme: `'dark'` or `'light'`. |
| `reducedMotion` | the user's `prefers-reduced-motion` | Keep motion to a minimum (see `useXrReducedMotion`). |
| `plugin` | `true` | Install `createXrUi`. Set `false` to install it yourself, for a theme object of your own. |
| `autoImports` | `true` | Auto-import the `Xr*` components and `useXr*` composables. |
| `tres` | `true` | Set up TresJS (compiler options, `TresCanvas`). Skipped when `@tresjs/nuxt` is installed. |

## A theme of your own

`nuxt.config` holds plain values, so a theme object goes in a plugin. Turn
the module's plugin off and install `createXrUi` yourself:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@vue-xr-ui/nuxt'],
  xrUi: { plugin: false },
})
```

```ts
// app/plugins/xr-ui.ts
import { createXrUi, darkTheme, defineTheme } from 'vue-xr-ui'

const brand = defineTheme(darkTheme, { name: 'brand', colors: { surface: '#101826' } })

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(createXrUi({ theme: brand }))
})
```

To restyle one part of a scene, `<XrThemeProvider :theme>` works with the
module's plugin on. See [Theming](./theming).

## The emulator

`createXrEmulator` from `vue-xr-ui/emulator` is not auto-imported: import it
where you need it, and only in development:

```vue
<script setup lang="ts">
import { createXrEmulator } from 'vue-xr-ui/emulator'

const emulator = import.meta.dev ? createXrEmulator() : undefined
</script>

<template>
  <TresCanvas window-size>
    <XrScene :emulator="emulator">…</XrScene>
  </TresCanvas>
</template>
```

See [Testing in an emulator](./testing).
