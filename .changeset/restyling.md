---
'vue-xr-ui': minor
---

Restyling beyond the theme:

- `parts` on every component with inner parts: raw uikit properties per named part, merged after the defaults (`<XrSlider :parts="{ track: { height: 4 }, thumb: { width: 14 } }">`). The names are listed on each component's page.
- Headless composables keep the behaviour (mouse, ray, pinch, poke; capture; Tab, keys and the focus ring) and leave the look to you: `useXrCheckbox`, `useXrSlider`, `useXrSelect`, plus `useXrPress` and `useXrFocusable` for anything else. They take a template ref to an `<XrBox>`, which now exposes its uikit `node`.
- A new guide: Build your own look.
- `<XrSlider>` ends a drag when its pointer is lost (tracking lost) instead of keeping the dragged value.
