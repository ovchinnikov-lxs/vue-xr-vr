---
'vue-xr-ui': minor
---

Screen readers: `XrScene` mirrors the scene's controls into a visually hidden DOM tree next to the canvas, with their ARIA role, name and state in Tab order. A screen reader can browse and press them (the real control responds, and key focus follows), and Tabbing through the canvas reads out each control through a live region. Name a control without text with an `aria-label` attribute. New `XrScene` props `label` and `screenReader`; the headless composables take `label`, and `useXrFocusable` takes `accessible`. XrNumberInput's − / + buttons now step on Enter / Space.
