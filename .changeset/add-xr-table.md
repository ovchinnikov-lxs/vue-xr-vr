---
'vue-xr-ui': minor
'@vue-xr-ui/tokens': minor
---

Add XrVirtualList and XrTable: a list and a data table that build only the rows in view, so thousands of rows stay fast. XrTable has columns (fixed or shared width, alignment, formatting, `cell-<key>` slots), a header that sorts (`v-model:sort`, `manualSort`), row selection (`v-model:selected`, `row-click`), striped rows and an empty state.
