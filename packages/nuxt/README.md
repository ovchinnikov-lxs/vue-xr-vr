# @vue-xr-ui/nuxt

Nuxt module for [vue-xr-ui](https://vue-xr-ui.vercel.app): Vue components for
WebXR (VR and mixed reality) on TresJS, for the Meta Quest 3 browser, PC VR
and desktop.

```bash
pnpm add @vue-xr-ui/nuxt vue-xr-ui @tresjs/core three
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@vue-xr-ui/nuxt'],
  xrUi: { theme: 'dark' }, // optional
})
```

That is the whole setup. The module installs the vue-xr-ui plugin,
auto-imports every `Xr*` component, every `useXr*` composable and
`TresCanvas`, sets up TresJS's template compiler, and keeps the 3D scene out
of server rendering (the canvas renders in the browser only).

Options, a custom theme and the emulator: [the Nuxt guide](https://vue-xr-ui.vercel.app/guide/nuxt).

MIT
