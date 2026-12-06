import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrRadioGroup, type XrRadioOption } from '../src/components/XrRadioGroup'

async function setup(options: Array<string | XrRadioOption>, initial?: string, extra: Record<string, unknown> = {}) {
  const model = ref(initial)
  const changes: unknown[] = []
  const t = mount(() =>
    h(XrPanel, null, () => [
      h(XrRadioGroup, {
        name: 'group',
        options,
        modelValue: model.value,
        'onUpdate:modelValue': (v: string) => (model.value = v),
        onChange: (v: unknown, o: unknown) => changes.push([v, o]),
        ...extra,
      }),
    ]),
  )
  await t.settle()
  const group = t.byName<UikitComponent>('group')
  const rows = () => group.children as UikitComponent[]
  const dotShown = (i: number) => rows()[i]!.children.find((c) => c.name === 'circle')!.children.some((c) => c.name === 'dot')
  return { t, model, changes, group, rows, dotShown }
}

describe('XrRadioGroup', () => {
  it('chooses an option on press, marks it and reports the change once', async () => {
    const r = await setup(['Small', 'Medium', { label: 'Large', value: 'L', description: 'Roomy' }], 'Small')
    expect(r.rows()).toHaveLength(3)
    expect(r.dotShown(0)).toBe(true)
    press(r.rows()[2]!)
    expect(r.model.value).toBe('L')
    expect(r.changes).toEqual([['L', { label: 'Large', value: 'L', description: 'Roomy' }]])
    await nextTick()
    expect(r.dotShown(2)).toBe(true)
    expect(r.dotShown(0)).toBe(false)
    // Pressing the chosen one again changes nothing.
    press(r.rows()[2]!)
    expect(r.changes).toHaveLength(1)
  })

  it('a disabled option, or a disabled group, cannot be chosen', async () => {
    const r = await setup(['A', { label: 'B', value: 'B', disabled: true }], 'A')
    press(r.rows()[1]!)
    expect(r.model.value).toBe('A')
    const d = await setup(['A', 'B'], 'A', { disabled: true })
    press(d.rows()[1]!)
    expect(d.model.value).toBe('A')
  })

  it('arrow keys choose the neighbour, skip disabled options and stop at the ends; focus follows', async () => {
    const r = await setup(['A', { label: 'B', value: 'B', disabled: true }, 'C'], 'A', { direction: 'row', gap: '6px' })
    const focus = r.t.keyFocus
    focus.move(1)
    expect(focus.current.value?.node).toBe(r.rows()[0])
    expect(focus.key('ArrowRight')).toBe(true)
    expect(r.model.value).toBe('C')
    expect(focus.current.value?.node).toBe(r.rows()[2])
    await nextTick()
    // Past the end: not used, so the key goes on to the page.
    expect(focus.key('ArrowDown')).toBe(false)
    expect(focus.key('ArrowUp')).toBe(true)
    expect(r.model.value).toBe('A')
    await nextTick()
    expect(focus.key('ArrowLeft')).toBe(false)
    // Enter on the focused option chooses it (already chosen: no change).
    expect(focus.key('Enter')).toBe(true)
    expect(r.changes).toHaveLength(2)
  })

  it('arrows do nothing in a disabled group', async () => {
    const r = await setup(['A', 'B'], 'A', { disabled: true })
    expect(r.t.keyFocus.move(1)).toBe(false)
    expect(r.model.value).toBe('A')
  })

  it('lays out as a wrapping row or a column with the theme spacing', async () => {
    const row = await setup(['A'], undefined, { direction: 'row', gap: 2 })
    expect(row.group.properties.value.flexDirection).toBe('row')
    expect(row.group.properties.value.flexWrap).toBe('wrap')
    const col = await setup(['A'])
    expect(col.group.properties.value.flexWrap).toBe('no-wrap')
  })
})
