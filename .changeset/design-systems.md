---
"vue-xr-ui": minor
"@vue-xr-ui/tokens": minor
---

Themes can now build a whole design language, not only colours: `theme.components` gives each component a `ui` and `parts` (or a function of its props returning them), merged under what an instance passes; a style can use an animated panel shader registered with `defineXrPanelEffect` (`panelMaterialClass: '<name>'`) and add animated ornaments (`decor`); `theme.motion.enter` sets how root panels, windows and dialogs appear (`rise`, `unfold`, `glitch`). Reduced motion holds shaders and ornaments still. New guide: Your own design language, with three example looks.
