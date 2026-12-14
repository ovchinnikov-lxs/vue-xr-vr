# <code>&lt;XrTable&gt;</code>

A data table: a header and rows in columns, built on [`<XrVirtualList>`](./XrVirtualList), so only the rows in view exist and 10 000 rows scroll as smoothly as ten. Press a sortable header to sort (ascending, descending, off) and a row to select it, with a ray, a fingertip or the mouse. Dragging the body scrolls and never selects.

<LiveDemo demo="table" />

## Usage

```vue
<script setup lang="ts">
const columns: XrTableColumn<Sensor>[] = [
  { key: 'name', label: 'Sensor', sortable: true },
  { key: 'room', label: 'Room', sortable: true },
  { key: 'temp', label: 'Temp', width: 110, align: 'right', sortable: true, format: (v) => `${v} °C` },
]
const sort = ref<XrTableSort | null>(null)
const selected = ref<PropertyKey | null>(null)
</script>

<template>
  <XrTable v-model:sort="sort" v-model:selected="selected" :columns="columns" :rows="sensors" striped />
</template>
```

### Columns

| Field | |
| --- | --- |
| `key` | The row property the column shows; also its name for sorting and its `cell-<key>` slot. |
| `label` | Header text (the key by default). |
| `width` | Fixed width in dmm. Without it the column shares the free width with the others by `grow` (1 by default). |
| `align` | `left`, `center` or `right`, for the header and the cells. |
| `format` | `(value, row) => string`: the cell's text. |
| `sortable` | The header sorts by this column. |
| `compare` | `(a, b) => number`: the order when sorting. Numbers sort by size and everything else as text, naturally (`Sensor 9` before `Sensor 10`) and case-blind. Empty values go last either way. |

### Sorting

Without `v-model:sort` the table keeps its own sort. With it, the parent owns it: a header press emits `update:sort` and the table follows the prop. `manual-sort` leaves the rows as given, for sorting on a server: listen to `update:sort`, fetch, and pass the sorted rows.

### Custom cells

A `cell-<key>` slot draws that column's cells: `{ row, value, index }`.

`scrollToIndex(index, align)` is exposed through a template ref (`XrTableExposed`). Rows without the `rowKey` property are told apart by their place in `rows`.

```vue
<XrTable :columns="columns" :rows="devices">
  <template #cell-status="{ value }">
    <XrProgress :value="value as number" />
  </template>
</XrTable>
```

::: warning Inside an XrWindow
Until [#90](https://github.com/ovchinnikov-lxs/vue-xr-vr/issues/90) is fixed, an XrTable in an `XrWindow` whose content grows past about 540 dmm can stretch the texts around it. Put it in a root `XrPanel`, or give those texts `:ui="{ flexShrink: 0 }"`.
:::

## API

<!--@include: ./api/XrTable.md-->
