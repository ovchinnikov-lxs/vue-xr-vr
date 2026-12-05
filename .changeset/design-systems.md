---
"vue-xr-ui": minor
"@vue-xr-ui/tokens": minor
---

Themes are now whole design languages, not only colours: `theme.components` gives each component a `ui` and `parts` (or a function of its props returning them), merged under what an instance passes; a style can name an animated panel shader (`panelMaterialClass: 'aurora' | 'holo' | 'grain' | 'segments'`, or your own with `defineXrPanelEffect`) and add animated ornaments (`decor`); `theme.motion.enter` sets how root panels appear (`rise`, `unfold`, `glitch`). Three complete presets ship as `themePresets`: `auroraTheme` (Liquid Aurora), `holoTheme` (Holo HUD) and `risoTheme` (Riso Print). New guide: Design systems.
