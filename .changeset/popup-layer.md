---
'vue-xr-ui': minor
---

Add `<XrPopupLayer>`: floats your own content at an element, the way `<XrSelect>` floats its list. It is a layout root of its own, so a scrolling `<XrList>` or an `overflow: hidden` box around the anchor does not clip it; it draws over the UI around it and moves with a carried window. Pair it with `useXrSelect` for a select or menu with your own look.
