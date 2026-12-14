import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrText } from '../src/components/XrText'
import { XrVirtualList, visibleRange, itemKeyOf, type XrVirtualListExposed, type XrVirtualRange } from '../src/components/XrVirtualList'
import { XrTable, compareValues, nextSort, sortRows, type XrTableSort } from '../src/components/XrTable'

const items = Array.from({ length: 5000 }, (_, i) => ({ id: `n${i}`, label: `Item ${i}` }))

/** Every uikit node under `node` with this name. */
function named(node: UikitComponent, name: string, out: UikitComponent[] = []): UikitComponent[] {
  for (const child of node.children) {
    if (child.name === name) out.push(child as UikitComponent)
    named(child as UikitComponent, name, out)
  }
  return out
}
const texts = (node: UikitComponent) =>
  named(node, 'text').map((n) => n.properties.value.text as string)

describe('visibleRange', () => {
  it('covers the view plus overscan, clamped to the list', () => {
    expect(visibleRange(0, 200, 50, 1000)).toEqual({ start: 0, end: 4 })
    expect(visibleRange(0, 200, 50, 1000, 3)).toEqual({ start: 0, end: 7 })
    expect(visibleRange(125, 200, 50, 1000)).toEqual({ start: 2, end: 7 })
    expect(visibleRange(125, 200, 50, 1000, 2)).toEqual({ start: 0, end: 9 })
    expect(visibleRange(0, 200, 50, 0)).toEqual({ start: 0, end: 0 })
  })

  it('ignores rubber-band overscroll past both ends', () => {
    expect(visibleRange(-80, 200, 50, 100)).toEqual({ start: 0, end: 4 })
    expect(visibleRange(99999, 200, 50, 100)).toEqual({ start: 96, end: 100 })
  })

  it('reads keys from a property, a function or the index', () => {
    expect(itemKeyOf('id', { id: 7 }, 3)).toBe(7)
    expect(itemKeyOf('id', { name: 'x' }, 3)).toBe(3)
    expect(itemKeyOf((item: { name: string }) => item.name, { name: 'x' }, 3)).toBe('x')
    expect(itemKeyOf('id', 'plain', 2)).toBe(2)
  })
})

describe('XrVirtualList', () => {
  async function list(count = items.length) {
    const list = ref<XrVirtualListExposed>()
    const ranges: XrVirtualRange[] = []
    const data = ref(items.slice(0, count))
    const t = mount(() =>
      h(XrPanel, null, () => [
        h(
          XrVirtualList,
          { ref: list, name: 'list', items: data.value, itemHeight: 50, maxHeight: 200, onRange: (r: XrVirtualRange) => ranges.push(r) },
          { default: ({ item }: { item: { label: string } }) => [h(XrText, { name: 'text', text: item.label })] },
        ),
      ]),
    )
    await t.settle()
    const node = t.byName<UikitComponent & { scrollPosition: { value: [number, number] }; maxScrollPosition: { value: [number?, number?] } }>('list')
    const scroll = async (y: number) => {
      node.scrollPosition.value = [0, y]
      await nextTick()
      t.frame()
      await t.settle()
    }
    return { t, list, ranges, data, node, scroll }
  }

  it('builds only the rows in view, and keeps the full scroll range', async () => {
    const l = await list()
    expect(texts(l.node)).toEqual(['Item 0', 'Item 1', 'Item 2', 'Item 3', 'Item 4', 'Item 5', 'Item 6'])
    expect(l.node.size.value?.[1]).toBe(200)
    expect(l.node.maxScrollPosition.value[1]).toBe(5000 * 50 - 200)
    expect(l.ranges.at(-1)).toEqual({ start: 0, end: 4 })
  })

  it('builds the rows of the new place as it scrolls', async () => {
    const l = await list()
    await l.scroll(100_000)
    // Rows 2000..2003 in view, three more on each side.
    expect(texts(l.node)).toEqual(Array.from({ length: 10 }, (_, i) => `Item ${1997 + i}`))
    expect(l.ranges.at(-1)).toEqual({ start: 2000, end: 2004 })
  })

  it('scrollToIndex brings a row into view, at the top or just enough', async () => {
    const l = await list()
    l.list.value!.scrollToIndex(1000, 'start')
    expect(l.node.scrollPosition.value[1]).toBe(50_000)
    l.list.value!.scrollToIndex(1001)
    expect(l.node.scrollPosition.value[1]).toBe(50_000)
    l.list.value!.scrollToIndex(1010)
    expect(l.node.scrollPosition.value[1]).toBe(1011 * 50 - 200)
    l.list.value!.scrollToIndex(1e9)
    expect(l.node.scrollPosition.value[1]).toBe(5000 * 50 - 200)
    await nextTick()
    expect(l.list.value!.range).toEqual({ start: 4996, end: 5000 })
  })

  it('shrinks to short content, and comes back when items are removed', async () => {
    const l = await list()
    await l.scroll(200_000)
    l.data.value = items.slice(0, 2)
    await nextTick()
    l.t.frame()
    await l.t.settle()
    expect(l.node.scrollPosition.value[1]).toBe(0)
    expect(texts(l.node)).toEqual(['Item 0', 'Item 1'])
    expect(l.node.size.value?.[1]).toBe(100)
  })
})

describe('XrTable', () => {
  const columns = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'temp', label: 'Temp', width: 80, align: 'right' as const, sortable: true, format: (v: unknown) => `${v}°` },
    { key: 'room', label: 'Room' },
  ]
  const rows = [
    { id: 1, name: 'b-sensor', temp: 21, room: 'Kitchen' },
    { id: 2, name: 'A-sensor', temp: 19.5, room: 'Hall' },
    { id: 3, name: 'sensor 10', temp: null, room: 'Bath' },
    { id: 4, name: 'sensor 9', temp: 30, room: 'Bed' },
  ]

  it('sorts by numbers, text (natural, case-blind) and keeps empties last both ways', () => {
    expect(compareValues(2, 10)).toBeLessThan(0)
    expect(compareValues('sensor 9', 'sensor 10')).toBeLessThan(0)
    expect(compareValues('a', 'B')).toBeLessThan(0)
    expect(sortRows(rows, columns, { key: 'temp', direction: 'asc' }).map((r) => r.id)).toEqual([2, 1, 4, 3])
    expect(sortRows(rows, columns, { key: 'temp', direction: 'desc' }).map((r) => r.id)).toEqual([4, 1, 2, 3])
    expect(sortRows(rows, columns, { key: 'name', direction: 'desc' }).map((r) => r.id)).toEqual([3, 4, 1, 2])
    expect(sortRows(rows, columns, null)).toBe(rows)
  })

  it('cycles a header: ascending, descending, off', () => {
    expect(nextSort(null, 'a')).toEqual({ key: 'a', direction: 'asc' })
    expect(nextSort({ key: 'a', direction: 'asc' }, 'a')).toEqual({ key: 'a', direction: 'desc' })
    expect(nextSort({ key: 'a', direction: 'desc' }, 'a')).toBeNull()
    expect(nextSort({ key: 'a', direction: 'desc' }, 'b')).toEqual({ key: 'b', direction: 'asc' })
  })

  async function table(extra: Record<string, unknown> = {}, data: Record<string, unknown>[] = rows) {
    const selected = ref<PropertyKey | null>(null)
    const events: unknown[] = []
    const t = mount(() =>
      h(XrPanel, null, () => [
        h(XrTable, {
          name: 'table',
          columns,
          rows: data,
          selected: selected.value,
          'onUpdate:selected': (k: PropertyKey) => (selected.value = k),
          'onUpdate:sort': (s: XrTableSort | null) => events.push(['sort', s]),
          onRowClick: (row: { id: number }, index: number) => events.push(['row', row.id, index]),
          ...extra,
        }),
      ]),
    )
    await t.settle()
    const cellTexts = (key: string) => named(t.byName('body'), `cell-${key}`).map((c) => texts2(c))
    return { t, selected, events, cellTexts }
  }
  const texts2 = (cell: UikitComponent) => {
    const out: string[] = []
    const visit = (n: UikitComponent) => {
      if (typeof n.properties?.value.text === 'string') out.push(n.properties.value.text as string)
      for (const c of n.children) visit(c as UikitComponent)
    }
    visit(cell)
    return out.join('')
  }

  it('shows formatted cells, header and column widths that line up', async () => {
    const s = await table()
    expect(s.cellTexts('name')).toEqual(['b-sensor', 'A-sensor', 'sensor 10', 'sensor 9'])
    expect(s.cellTexts('temp')).toEqual(['21°', '19.5°', 'null°', '30°'])
    const header = s.t.byName('header-temp')
    const cell = named(s.t.byName('body'), 'cell-temp')[0]!
    expect(header.size.value?.[0]).toBe(80)
    expect(cell.size.value?.[0]).toBe(80)
    expect(s.t.byName('header-name').size.value?.[0]).toBeCloseTo(named(s.t.byName('body'), 'cell-name')[0]!.size.value![0], 0)
  })

  it('sorts by a pressed header, uncontrolled, and cycles back', async () => {
    const s = await table()
    press(s.t.byName('header-name'))
    await nextTick()
    await s.t.settle()
    expect(s.cellTexts('name')).toEqual(['A-sensor', 'b-sensor', 'sensor 9', 'sensor 10'])
    expect(named(s.t.byName('header-name'), 'sort-icon')).toHaveLength(1)
    press(s.t.byName('header-name'))
    await nextTick()
    await s.t.settle()
    expect(s.cellTexts('name')).toEqual(['sensor 10', 'sensor 9', 'b-sensor', 'A-sensor'])
    press(s.t.byName('header-name'))
    await nextTick()
    await s.t.settle()
    expect(s.cellTexts('name')).toEqual(['b-sensor', 'A-sensor', 'sensor 10', 'sensor 9'])
    // A column that does not sort ignores presses.
    press(s.t.byName('header-room'))
    expect(s.events).toEqual([
      ['sort', { key: 'name', direction: 'asc' }],
      ['sort', { key: 'name', direction: 'desc' }],
      ['sort', null],
    ])
  })

  it('follows a controlled sort, and manualSort leaves the order alone', async () => {
    const s = await table({ sort: { key: 'temp', direction: 'desc' } })
    expect(s.cellTexts('name')).toEqual(['sensor 9', 'b-sensor', 'A-sensor', 'sensor 10'])
    press(s.t.byName('header-name'))
    await nextTick()
    // Controlled: the parent did not take the new sort, so the order stays.
    expect(s.cellTexts('name')).toEqual(['sensor 9', 'b-sensor', 'A-sensor', 'sensor 10'])
    expect(s.events).toEqual([['sort', { key: 'name', direction: 'asc' }]])
    const m = await table({ sort: { key: 'temp', direction: 'desc' }, manualSort: true })
    expect(m.cellTexts('name')).toEqual(['b-sensor', 'A-sensor', 'sensor 10', 'sensor 9'])
  })

  it('selects a pressed row and reports it', async () => {
    const s = await table()
    press(s.t.byName('row-3'))
    await nextTick()
    expect(s.selected.value).toBe(3)
    expect(s.events).toEqual([['row', 3, 2]])
    expect(s.t.byName('row-3').properties.value.backgroundColor).not.toBe(s.t.byName('row-1').properties.value.backgroundColor)
  })

  it('keeps the selection on a row without an id when the sort changes', async () => {
    const plain = rows.map(({ id: _id, ...rest }) => rest)
    const s = await table({}, plain)
    press(s.t.byName('row-1'))
    await nextTick()
    expect(s.selected.value).toBe(1)
    press(s.t.byName('header-name'))
    await nextTick()
    await s.t.settle()
    // A-sensor (rows[1]) is first now, and still the selected one.
    expect(s.cellTexts('name')[0]).toBe('A-sensor')
    expect(s.t.byName('row-1').properties.value.backgroundColor).not.toBe(s.t.byName('row-0').properties.value.backgroundColor)
  })

  it('shows the empty text with no rows', async () => {
    const s = await table({ emptyText: 'Nothing here' }, [])
    expect(texts2(s.t.byName('empty'))).toBe('Nothing here')
  })

  it('builds only the rows in view of a big table', async () => {
    const big = Array.from({ length: 10_000 }, (_, i) => ({ id: i, name: `Sensor ${i}`, temp: i % 40, room: 'Lab' }))
    const s = await table({ maxHeight: 300, rowHeight: 50 }, big)
    expect(s.cellTexts('name')).toEqual(Array.from({ length: 9 }, (_, i) => `Sensor ${i}`))
  })
})
