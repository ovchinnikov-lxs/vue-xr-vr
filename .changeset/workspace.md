---
'vue-xr-ui': minor
'@vue-xr-ui/tokens': minor
---

Add `useXrWorkspace()`: the windows of a scene work as a set. The last used window is active and the other closable ones dim (theme part `XrWindow.inactive`); `recenter()` brings every open window back in front of the viewer; `layout()` / `restore()` save and load where they are. `XrWindow` gets `closable` and `v-model:open`, and a window without `position` opens where it does not cover the others.
