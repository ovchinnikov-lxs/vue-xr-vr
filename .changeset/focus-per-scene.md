---
'vue-xr-ui': patch
---

Text focus and the modal dialog stack belong to one `<XrScene>`, not to the page: with two canvases on a page, an open `<XrDialog>` in one no longer stops text fields in the other from taking focus, and an `<XrKeyboard>` types only into fields of its own scene.
