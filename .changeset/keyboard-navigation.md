---
'vue-xr-ui': patch
---

Keyboard navigation: with the canvas focused, Tab and Shift+Tab move through the scene's controls in template order (skipping disabled and hidden ones, and staying inside an open dialog), Enter and Space press, and arrows step through tabs, radio options, select options and sliders. A focus ring in the theme's `focusRing` colour shows after keyboard use and hides on any pointer press. The canvas gets `tabindex="0"`.
