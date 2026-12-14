import { computed, defineComponent, h, ref, watch, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { Container } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useUikitNode } from '../runtime/node'
import { usePress, type ControlPointerEvent } from '../runtime/press'
import { KEYBOARD_EVENT, useFocusable } from '../runtime/focus'
import { partsProp } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'
import { XrText } from './XrText'
import { XrIcon, type XrIconNode } from './XrIcon'
import { XrVirtualList, itemKeyOf, type XrItemKey, type XrVirtualListExposed, type XrVirtualRange } from './XrVirtualList'

/** A row of an XrTable: any object; columns read their `key` from it. */
export type XrTableRow = Record<string, unknown>

/** One column of an XrTable. */
export interface XrTableColumn<Row = XrTableRow> {
  /** The row property this column shows, and its name for sorting and the `cell-<key>` slot. */
  key: string
  /** Header text. Defaults to the key. */
  label?: string
  /** Fixed width (dmm). Without it the column shares the free width with the others by `grow`. */
  width?: number
  /** Share of the free width for a column without `width`. Default 1. */
  grow?: number
  /** Horizontal alignment of the header and the cells. */
  align?: 'left' | 'center' | 'right'
  /** The header sorts the rows by this column when pressed. */
  sortable?: boolean
  /** Text for a cell. Defaults to the value as a string. */
  format?: (value: unknown, row: Row) => string
  /** Order of two values when sorting. Defaults to numbers by size, anything else as text (`localeCompare`, numeric). */
  compare?: (a: unknown, b: unknown) => number
}

/** What XrTable exposes through a template ref. */
export interface XrTableExposed {
  /** Scrolls row `index` (in the sorted order) into view: at the top (`start`), or just enough (`nearest`). */
  scrollToIndex(index: number, align?: 'start' | 'nearest'): void
}

/** How an XrTable is sorted. */
export interface XrTableSort {
  /** The column key. */
  key: string
  direction: 'asc' | 'desc'
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const isEmpty = (value: unknown) => value == null || value === ''

export function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime()
  return collator.compare(String(a), String(b))
}

/**
 * `rows` sorted by `sort` (a new array; the same one when there is nothing
 * to sort by). Stable. Empty values (`null`, `undefined`, `''`) go last
 * either way: a missing reading is not the coldest or the warmest one.
 */
export function sortRows<Row extends XrTableRow>(rows: readonly Row[], columns: readonly XrTableColumn<Row>[], sort: XrTableSort | null | undefined): readonly Row[] {
  if (!sort) return rows
  const column = columns.find((c) => c.key === sort.key)
  if (!column) return rows
  const compare = column.compare ?? compareValues
  const sign = sort.direction === 'desc' ? -1 : 1
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const x = a.row[sort.key]
      const y = b.row[sort.key]
      const empty = Number(isEmpty(x)) - Number(isEmpty(y))
      return empty || (isEmpty(x) ? 0 : sign * compare(x, y)) || a.index - b.index
    })
    .map((entry) => entry.row)
}

/** The next sort when a header is pressed: ascending, then descending, then none. */
export function nextSort(current: XrTableSort | null | undefined, key: string): XrTableSort | null {
  if (current?.key !== key) return { key, direction: 'asc' }
  return current.direction === 'asc' ? { key, direction: 'desc' } : null
}

const CHEVRON_UP: XrIconNode = [['path', { d: 'm18 15-6-6-6 6' }]]
const CHEVRON_DOWN: XrIconNode = [['path', { d: 'm6 9 6 6 6-6' }]]

function columnSize(column: XrTableColumn<never>): Record<string, unknown> {
  return column.width != null
    ? { width: column.width, flexShrink: 0 }
    : { flexGrow: column.grow ?? 1, flexShrink: 1, flexBasis: 0, minWidth: 0 }
}

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' } as const
// Shared, so unchanged cells keep identical props and their nodes are not reset while scrolling.
const SHRINK = { flexShrink: 1 }

/** A plain flex box for the table's anatomy. */
const Box = defineComponent({
  name: 'XrTableBox',
  inheritAttrs: false,
  props: { ui: { type: Object as PropType<Record<string, unknown>>, required: true } },
  setup(props, { slots }) {
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => props.ui,
    )
    return () => render(slots.default?.())
  },
})

/** A header cell; a button when its column sorts. */
const HeaderCell = defineComponent({
  name: 'XrTableHeaderCell',
  inheritAttrs: false,
  props: {
    column: { type: Object as PropType<XrTableColumn<never>>, required: true },
    sort: { type: Object as PropType<XrTableSort | null>, default: null },
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  emits: ['sort'],
  setup(props, { emit }) {
    const theme = useXrTheme()
    const sortable = () => props.column.sortable === true
    const press = usePress({ disabled: () => !sortable(), onPress: () => emit('sort') })
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          ...columnSize(props.column),
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: JUSTIFY[props.column.align ?? 'left'],
          gap: t.space[1],
          alignSelf: 'stretch',
          paddingX: t.space[3],
          borderRadius: t.radius.sm,
          overflow: 'hidden',
          ...(sortable()
            ? { cursor: 'pointer', hover: { backgroundColor: t.colors.ghostHover }, active: { backgroundColor: t.colors.ghostActive }, ...press }
            : {}),
          ...props.ui,
        }
      },
    )
    useFocusable(node, {
      disabled: () => !sortable(),
      activate: () => emit('sort'),
      radius: () => theme.value.radius.sm,
      inside: true,
    })
    return () => {
      const sorted = props.sort?.key === props.column.key ? props.sort.direction : null
      return render([
        h(XrText, { variant: 'label', muted: sorted == null, text: props.column.label ?? props.column.key, ui: SHRINK }),
        ...(sorted ? [h(XrIcon, { name: 'sort-icon', icon: sorted === 'asc' ? CHEVRON_UP : CHEVRON_DOWN, size: 16, strokeWidth: 3, ui: { flexShrink: 0 } })] : []),
      ])
    }
  },
})

/** A body row: pressing it selects it, unless the list was dragged from it. */
const TableRow = defineComponent({
  name: 'XrTableRow',
  inheritAttrs: false,
  props: {
    selected: Boolean,
    striped: Boolean,
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  emits: ['press'],
  setup(props, { slots, emit }) {
    const theme = useXrTheme()
    // 1 cm of travel turns a tap into a scroll, as in XrListItem.
    const press = usePress({ disabled: () => false, cancelAfter: 0.01, onPress: (e) => emit('press', e) })
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        const c = t.colors
        return {
          flexDirection: 'row',
          alignItems: 'center',
          flexGrow: 1,
          borderRadius: t.radius.md,
          color: c.text,
          cursor: 'pointer',
          backgroundColor: props.selected ? c.secondary : props.striped ? c.surfaceSunken : 'rgba(0,0,0,0)',
          hover: { backgroundColor: props.selected ? c.secondaryHover : c.ghostHover },
          active: { backgroundColor: c.ghostActive },
          ...press,
          ...props.ui,
        }
      },
    )
    useFocusable(node, { disabled: () => false, activate: () => emit('press', KEYBOARD_EVENT), radius: () => theme.value.radius.md, inside: true })
    return () => render(slots.default?.())
  },
})

/**
 * A data table: a header and rows in columns, built on XrVirtualList so
 * only the rows in view exist and thousands of rows stay fast. Press a
 * sortable column's header to sort (ascending, descending, off); press a
 * row to select it. `cell-<key>` slots draw a column's cells yourself.
 *
 * ```vue
 * <XrTable :columns="[{ key: 'name', sortable: true }, { key: 'temp', label: '°C', width: 80, align: 'right' }]"
 *          :rows="sensors" v-model:selected="picked" />
 * ```
 */
export const XrTable = defineComponent({
  name: 'XrTable',
  inheritAttrs: false,
  props: {
    /** The columns, left to right. */
    columns: { type: Array as PropType<readonly XrTableColumn<any>[]>, required: true },
    /** The rows: objects that the columns read by `key`. */
    rows: { type: Array as PropType<readonly XrTableRow[]>, required: true },
    /** What tells rows apart, for selection and to keep a row's state when rows move: a property name or a function. Defaults to `id`, then the row's index in `rows`. */
    rowKey: { type: [String, Function] as PropType<XrItemKey<any>>, default: 'id' },
    /** Height of every row (dmm). Defaults to the theme's smallest target. */
    rowHeight: { type: Number, default: undefined },
    /** Height (dmm) of the body above which it scrolls; the header stays. */
    maxHeight: { type: Number, default: 320 },
    /** The sort (`v-model:sort`): `{ key, direction }`, or `null` for the rows' own order. Left out, the table keeps its own. */
    sort: { type: Object as PropType<XrTableSort | null>, default: undefined },
    /** Leave the order to you (sorting on a server): headers still emit `update:sort`, but rows stay as given. */
    manualSort: Boolean,
    /** Key of the selected row (`v-model:selected`). */
    selected: { type: [String, Number, Symbol] as PropType<PropertyKey | null>, default: null },
    /** Shade every other row. */
    striped: Boolean,
    /** Text when there are no rows. The `empty` slot replaces it. */
    emptyText: { type: String, default: 'No rows' },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part, merged after the defaults: `header` (the header row), `headerCell`, `row`, `cell`. */
    parts: partsProp<'header' | 'headerCell' | 'row' | 'cell'>(),
  },
  emits: {
    /** The sort changed by a header press. */
    'update:sort': (_sort: XrTableSort | null) => true,
    /** A row was pressed: its key. */
    'update:selected': (_key: PropertyKey) => true,
    /** A row was pressed, with any input; not when the body was dragged from it. */
    'row-click': (_row: XrTableRow, _index: number, _event: ControlPointerEvent) => true,
    /** The rows in view changed (indexes in the sorted order, end exclusive). */
    range: (_range: XrVirtualRange) => true,
  },
  slots: Object as SlotsType<{
    /** Shown when there are no rows. */
    empty: Record<string, never>
    /** `cell-<key>`: one cell of that column, `{ row, value, index }`. */
    [cell: `cell-${string}`]: { row: XrTableRow; value: unknown; index: number }
  }>,
  setup(props, { slots, emit, expose }) {
    const styled = useComponentStyle('XrTable', props)
    const theme = useXrTheme()
    const ownSort = ref<XrTableSort | null>(props.sort ?? null)
    watch(
      () => props.sort,
      (sort) => sort !== undefined && (ownSort.value = sort),
    )
    const sorted = computed(() => (props.manualSort ? props.rows : sortRows(props.rows, props.columns, ownSort.value)))
    const rowHeight = computed(() => props.rowHeight ?? theme.value.interaction.minTarget)
    const list = ref<XrVirtualListExposed>()

    const toggleSort = (key: string) => {
      const next = nextSort(ownSort.value, key)
      // Uncontrolled: keep it here. Controlled: the parent's prop comes back.
      if (props.sort === undefined) ownSort.value = next
      emit('update:sort', next)
    }

    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => ({ flexDirection: 'column', alignSelf: 'stretch', flexShrink: 0, gap: theme.value.space[1], ...styled.ui }),
    )

    expose({
      scrollToIndex: (index: number, align?: 'start' | 'nearest') => list.value?.scrollToIndex(index, align),
    } satisfies XrTableExposed)

    // Built once per column, not per cell: a cell rendered again with an
    // equal but new object would reset its uikit node on every scrolled row.
    const cellUi = computed(() => {
      const t = theme.value
      return new Map(
        props.columns.map((column) => [
          column.key,
          {
            ...columnSize(column),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: JUSTIFY[column.align ?? 'left'],
            alignSelf: 'stretch',
            paddingX: t.space[3],
            overflow: 'hidden',
            ...styled.parts.cell,
          },
        ]),
      )
    })
    // Rows without a key fall back to their place in `rows`, not in the
    // sorted order, so a selection stays on its row when the sort changes.
    const rowIndex = computed(() => new Map(props.rows.map((row, i) => [row, i])))
    const keyOf = (item: unknown) => itemKeyOf(props.rowKey, item as XrTableRow, rowIndex.value.get(item as XrTableRow) ?? -1)

    const cell = (column: XrTableColumn<any>, row: XrTableRow, index: number): VNodeChild => {
      const value = row[column.key]
      const custom = slots[`cell-${column.key}`]
      return h(
        Box,
        {
          name: `cell-${column.key}`,
          ui: cellUi.value.get(column.key)!,
        },
        () =>
          custom
            ? custom({ row, value, index })
            : [h(XrText, { variant: 'body', text: column.format ? column.format(value, row) : value == null ? '' : String(value), align: column.align, ui: SHRINK })],
      )
    }

    return () => {
      const t = theme.value
      const header = h(
        Box,
        {
          name: 'header',
          ui: {
            flexDirection: 'row',
            alignItems: 'stretch',
            flexShrink: 0,
            height: t.interaction.minTarget,
            borderBottomWidth: 1,
            borderColor: t.colors.border,
            ...styled.parts.header,
          },
        },
        () =>
          props.columns.map((column) =>
            h(HeaderCell, {
              key: column.key,
              name: `header-${column.key}`,
              column,
              sort: ownSort.value,
              ui: styled.parts.headerCell,
              onSort: () => toggleSort(column.key),
            }),
          ),
      )
      const body =
        sorted.value.length === 0
          ? h(
              Box,
              { name: 'empty', ui: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0, height: rowHeight.value * 2 } },
              () => slots.empty?.({}) ?? [h(XrText, { variant: 'body', muted: true, text: props.emptyText })],
            )
          : h(
              XrVirtualList,
              {
                ref: list,
                name: 'body',
                items: sorted.value,
                itemHeight: rowHeight.value,
                maxHeight: props.maxHeight,
                itemKey: keyOf,
                onRange: (range: XrVirtualRange) => emit('range', range),
              },
              {
                default: ({ item, index }: { item: unknown; index: number }) => {
                  const row = item as XrTableRow
                  const key = keyOf(row)
                  return [
                    h(
                      TableRow,
                      {
                        name: `row-${String(key)}`,
                        selected: props.selected != null && key === props.selected,
                        striped: props.striped && index % 2 === 1,
                        ui: styled.parts.row,
                        onPress: (event: ControlPointerEvent) => {
                          emit('update:selected', key)
                          emit('row-click', row, index, event)
                        },
                      },
                      () => props.columns.map((column) => cell(column, row, index)),
                    ),
                  ]
                },
              },
            )
      return render([header, body])
    }
  },
})
