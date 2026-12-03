---
'vue-xr-ui': minor
---

**Breaking:** the WebXR emulator is opt-in, from its own entry. `<XrScene>` no longer injects it by default, and `iwer`, `@iwer/devui` and `@iwer/sem` are optional peer dependencies instead of dependencies, so an app that does not use it no longer bundles our copy (devui 2 with React, the synthetic rooms). (@pmndrs/xr still depends on an older iwer of its own.)

Migrate: `npm i -D iwer @iwer/devui @iwer/sem`, then

```ts
import { createXrEmulator } from 'vue-xr-ui/emulator'
const emulator = import.meta.env.DEV ? createXrEmulator({ room: 'kitchen' }) : undefined
```

and `<XrScene :emulator="emulator">`. `:emulator="false"` can go; `true` or an options object now logs a warning and does nothing.
