# <code>&lt;XrVirtualList&gt;</code>

A scrolling list for thousands of items. Only the rows in view (and a few more on each side, `overscan`) exist; the rest are built as you scroll, so a 5 000-item log costs about as much as a 10-item one. Scroll it like an [`<XrList>`](./XrList): drag with a ray or a finger, or use the mouse wheel. A drag never presses a row.

<LiveDemo demo="virtual-list" />

## Usage

Every row has the same height, `itemHeight` (dmm, the theme's smallest target by default). The default slot draws one item; it comes typed as `unknown`, so cast it to your item type:

```vue
<XrVirtualList :items="events" :item-height="60" :max-height="240" item-key="id">
  <template #default="{ item }">
    <XrListItem :label="(item as LogEntry).title" :description="(item as LogEntry).detail" @click="open(item as LogEntry)" />
  </template>
</XrVirtualList>
```

- **Keys.** `itemKey` (a property name or a function, `id` by default) keeps a row's state with its item when items are added, removed or sorted.
- **Loading more.** The `range` event reports the rows in view (`{ start, end }`, end exclusive): fetch the next page when `end` comes close to `items.length`.
- **Jumping.** Through a template ref, `scrollToIndex(index, 'start' | 'nearest')` scrolls a row into view.
- **Key focus.** Rows out of view do not exist, so Tab reaches only the built ones; use `scrollToIndex` to bring a row in.

For columns, sorting and selection, use [`<XrTable>`](./XrTable), which is built on it.

## API

<!--@include: ./api/XrVirtualList.md-->
