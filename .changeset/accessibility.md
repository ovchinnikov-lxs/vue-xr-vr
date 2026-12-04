---
'vue-xr-ui': patch
'@vue-xr-ui/tokens': patch
---

Accessibility:
- Reduced motion: `useXrReducedMotion()` (and `createXrUi({ reducedMotion })`) follows `prefers-reduced-motion`. When on, `<XrFollow>` jumps instead of gliding and buttons do not grow on hover.
- Contrast: both themes meet WCAG AA for every text colour on its surfaces. The dark theme's accent is a little deeper (`#3d6cf2`) so white labels reach 4.5:1, its hover no longer lightens, the light theme's hover and danger are darker. `withAccent()` picks the label colour that reads better, and derives hover and pressed shades that never read worse than the accent.
- A new Accessibility guide.
