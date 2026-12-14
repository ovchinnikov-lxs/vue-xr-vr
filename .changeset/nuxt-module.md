---
"@vue-xr-ui/nuxt": minor
"vue-xr-ui": minor
---

New package `@vue-xr-ui/nuxt`: add `modules: ['@vue-xr-ui/nuxt']` to `nuxt.config` and a Nuxt app gets vue-xr-ui with no other setup. It installs the plugin (`xrUi: { theme, reducedMotion }`), auto-imports every `Xr*` component, `useXr*` composable and `TresCanvas` with types, sets up TresJS's template compiler (unless `@tresjs/nuxt` is installed), and renders the 3D scene in the browser only while the page around it stays server-rendered.
