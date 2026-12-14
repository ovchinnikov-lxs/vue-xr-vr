import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType, type SlotsType, type VNodeChild } from 'vue'
import { Container } from '@pmndrs/uikit'
import { effect } from '@preact/signals-core'
import { useXrTheme } from '../composables/useXrTheme'
import { useUikitNode } from '../runtime/node'
import { useComponentStyle } from '../runtime/style'

/** A key that tells rows apart: a property name of the item, or a function of it. */
export type XrItemKey<T = unknown> = string | ((item: T, index: number) => PropertyKey)

/** The rows of an XrVirtualList in view, end exclusive. */
export interface XrVirtualRange {
  start: number
  end: number
}

/** What XrVirtualList exposes through a template ref. */
export interface XrVirtualListExposed {
  /** Scrolls so that row `index` is in view: at the top (`start`), or just enough (`nearest`). */
  scrollToIndex(index: number, align?: 'start' | 'nearest'): void
  /** The rows in view now, end exclusive. */
  readonly range: XrVirtualRange
}

export function itemKeyOf<T>(key: XrItemKey<T> | undefined, item: T, index: number): PropertyKey {
  if (typeof key === 'function') return key(item, index)
  if (key != null && item != null && typeof item === 'object') {
    const value = (item as Record<string, unknown>)[key]
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'symbol') return value
  }
  return index
}

/**
 * The rows to build for a scroll offset: the ones in view plus `overscan`
 * on each side, so a quick flick does not show empty space for a frame.
 */
export function visibleRange(scroll: number, view: number, rowHeight: number, count: number, overscan = 0): XrVirtualRange {
  if (count === 0 || rowHeight <= 0) return { start: 0, end: 0 }
  const max = Math.max(0, count * rowHeight - view)
  // Rubber-band scrolling goes past both ends for a moment.
  const top = Math.min(Math.max(scroll, 0), max)
  const start = Math.max(0, Math.floor(top / rowHeight) - overscan)
  const end = Math.min(count, Math.ceil((top + view) / rowHeight) + overscan)
  return { start, end }
}

/** The content box: as tall as every row together, so the scrollbar and the scroll range are right. */
const VirtualContent = defineComponent({
  name: 'XrVirtualContent',
  inheritAttrs: false,
  props: { height: { type: Number, required: true } },
  setup(props, { slots }) {
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => ({ flexDirection: 'column', alignSelf: 'stretch', flexShrink: 0, height: props.height }),
    )
    return () => render(slots.default?.())
  },
})

/**
 * One built row, placed absolutely at its index. Absolute rows never need
 * re-sorting when rows come and go while scrolling (flex children follow
 * `children` order, see node.ts), and none of them moves the others.
 */
const VirtualRow = defineComponent({
  name: 'XrVirtualRow',
  inheritAttrs: false,
  props: {
    top: { type: Number, required: true },
    height: { type: Number, required: true },
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  setup(props, { slots }) {
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => ({
        positionType: 'absolute',
        positionTop: props.top,
        positionLeft: 0,
        positionRight: 0,
        height: props.height,
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'center',
        overflow: 'hidden',
        ...props.ui,
      }),
    )
    return () => render(slots.default?.())
  },
})

/**
 * A scrolling list that builds only the rows in view, so it stays fast with
 * thousands of items. Every row has the same height (`itemHeight`); the
 * default slot draws one item: `<template #default="{ item, index }">`.
 * Scroll it like an XrList: drag with a ray, a fingertip or the mouse, or
 * use the wheel.
 *
 * Rows out of view do not exist, so key focus (Tab) reaches only the built
 * ones; call `scrollToIndex` through a template ref to bring one in.
 */
export const XrVirtualList = defineComponent({
  name: 'XrVirtualList',
  inheritAttrs: false,
  props: {
    /** The items, one row each. Only the rows in view are built. */
    items: { type: Array as PropType<readonly unknown[]>, required: true },
    /** Height of every row (dmm). Put spacing between rows inside the row. */
    itemHeight: { type: Number, default: undefined },
    /** Height (dmm) of the list; shorter when its rows take less. */
    maxHeight: { type: Number, default: 240 },
    /** Rows built beyond each edge of the view, so a fast flick shows no gap. */
    overscan: { type: Number, default: 3 },
    /** What tells rows apart, so a row keeps its state when items move: a property name or a function. Defaults to `id`, then the index. */
    itemKey: { type: [String, Function] as PropType<XrItemKey>, default: 'id' },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  emits: {
    /** The rows in view changed (end exclusive): load more when `end` nears the length. */
    range: (_range: XrVirtualRange) => true,
  },
  slots: Object as SlotsType<{
    /** One row: `{ item, index }`. */
    default: { item: unknown; index: number }
  }>,
  setup(props, { slots, emit, expose }) {
    const styled = useComponentStyle('XrVirtualList', props)
    const theme = useXrTheme()
    const rowHeight = computed(() => props.itemHeight ?? theme.value.interaction.minTarget)
    const total = computed(() => props.items.length * rowHeight.value)
    const scrollY = ref(0)
    // Until layout gives the real height, assume the list is as tall as it may be.
    const viewHeight = ref(props.maxHeight)

    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          flexDirection: 'column',
          alignSelf: 'stretch',
          flexShrink: 0,
          maxHeight: props.maxHeight,
          overflow: 'scroll',
          scrollbarWidth: 6,
          scrollbarColor: t.colors.textMuted,
          scrollbarOpacity: 0.5,
          scrollbarBorderRadius: 3,
          ...styled.ui,
        }
      },
    )

    // Built rows with overscan, and the rows actually in view (for `range`).
    // Two computeds of plain numbers: scrolling within a row re-renders nothing.
    const start = computed(() => visibleRange(scrollY.value, viewHeight.value, rowHeight.value, props.items.length, props.overscan).start)
    const end = computed(() => visibleRange(scrollY.value, viewHeight.value, rowHeight.value, props.items.length, props.overscan).end)
    const inViewStart = computed(() => visibleRange(scrollY.value, viewHeight.value, rowHeight.value, props.items.length).start)
    const inViewEnd = computed(() => visibleRange(scrollY.value, viewHeight.value, rowHeight.value, props.items.length).end)
    watch([inViewStart, inViewEnd], ([s, e]) => emit('range', { start: s, end: e }), { immediate: true })

    let stop: (() => void) | undefined
    onMounted(() => {
      // uikit keeps the scroll offset and the laid-out size in signals.
      stop = effect(() => {
        scrollY.value = node.scrollPosition.value[1]
        const size = node.size.value
        if (size) viewHeight.value = size[1]
      })
    })
    onBeforeUnmount(() => stop?.())

    // Items removed: a list scrolled past its new end comes back.
    watch(total, () => {
      const max = Math.max(0, total.value - viewHeight.value)
      const [x, y] = node.scrollPosition.peek()
      if (y > max) node.scrollPosition.value = [x, max]
    })

    const scrollToIndex = (index: number, align: 'start' | 'nearest' = 'nearest') => {
      const h = rowHeight.value
      const i = Math.min(Math.max(Math.floor(index), 0), Math.max(props.items.length - 1, 0))
      const max = Math.max(0, total.value - viewHeight.value)
      const [x, y] = node.scrollPosition.peek()
      let next = i * h
      if (align === 'nearest') {
        if (next >= y && next + h <= y + viewHeight.value) return
        if (next > y) next = next + h - viewHeight.value
      }
      next = Math.min(Math.max(next, 0), max)
      node.scrollPosition.value = [x, next]
      node.root.peek()?.requestRender?.()
    }
    expose({
      scrollToIndex,
      get range() {
        return { start: inViewStart.value, end: inViewEnd.value }
      },
    } satisfies XrVirtualListExposed)

    return () => {
      const h0 = rowHeight.value
      const rows: VNodeChild[] = []
      for (let i = start.value; i < end.value; i++) {
        const item = props.items[i]
        rows.push(
          h(VirtualRow, { key: itemKeyOf(props.itemKey, item, i), top: i * h0, height: h0 }, () => slots.default?.({ item, index: i })),
        )
      }
      return render([h(VirtualContent, { height: total.value }, () => rows)])
    }
  },
})
