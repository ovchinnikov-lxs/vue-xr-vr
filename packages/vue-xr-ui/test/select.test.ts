// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Object3D } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrSelect } from '../src/components/XrSelect'
import { XrButton } from '../src/components/XrButton'
import { RENDER_LAYER } from '../src/runtime/context'

async function select(extra: Record<string, unknown> = {}, provides: Array<[unknown, unknown]> = []) {
  const model = ref<string | number | undefined>('b')
  const disabled = ref(false)
  const events: unknown[] = []
  const exposed = ref<{ open(): void; close(): void }>()
  const t = mount(
    () =>
      h(XrPanel, null, () => [
        h(XrSelect, {
          ref: exposed,
          name: 'pick',
          options: ['a', 'b', { label: 'Cee', value: 'c', description: 'third' }, { label: 'Off', value: 'off', disabled: true }, { label: 'Four', value: 4 }],
          modelValue: model.value,
          disabled: disabled.value,
          'onUpdate:modelValue': (v: string) => (model.value = v),
          onChange: (v: unknown) => events.push(['change', v]),
          onOpen: () => events.push('open'),
          onClose: () => events.push('close'),
          ...extra,
        }),
        h(XrButton, { name: 'other', label: 'x' }),
      ]),
    provides,
  )
  await t.settle()
  const trigger = t.byName<UikitComponent>('trigger')
  const popup = () => t.byName<UikitComponent>('pick-popup')
  const isOpen = () => (t.byName<UikitComponent>('options').properties.value.display as string) === 'flex'
  const open = async () => {
    press(trigger)
    await nextTick()
    t.frame()
    await t.settle()
  }
  return { t, model, disabled, events, trigger, popup, isOpen, open, exposed }
}

describe('XrSelect', () => {
  it('opens on press, chooses an option, closes and reports the change', async () => {
    const s = await select()
    await s.open()
    expect(s.isOpen()).toBe(true)
    expect(s.popup().parent).toBe(s.t.scene)
    press(s.t.byName('option-c'))
    expect(s.model.value).toBe('c')
    expect(s.events).toEqual(['open', ['change', 'c'], 'close'])
    await nextTick()
    s.t.frame()
    expect(s.isOpen()).toBe(false)
    expect(s.popup().properties.value.display).toBe('none')
  })

  it('choosing the current option closes without a change; a disabled option does nothing', async () => {
    const s = await select()
    await s.open()
    press(s.t.byName('option-off'))
    expect(s.isOpen()).toBe(true)
    press(s.t.byName('option-b'))
    expect(s.events).toEqual(['open', 'close'])
  })

  it('closes on a press outside, not on one inside it or a hand hovering over nothing', async () => {
    const s = await select()
    await s.open()
    s.t.sceneDown({ pointerId: 1, object: s.trigger } as never)
    s.t.sceneDown({ pointerId: 1, object: s.t.byName('option-a') } as never)
    s.t.sceneDown({ pointerId: 1, object: Object.assign(new Object3D(), { isVoidObject: true }), details: { type: 'sphere' } } as never)
    expect(s.events).toEqual(['open'])
    s.t.sceneDown({ pointerId: 1, object: s.t.byName('other') } as never)
    expect(s.events).toEqual(['open', 'close'])
  })

  it('Escape closes the list and stops there; other keys pass', async () => {
    const s = await select()
    await s.open()
    const outer = vi.fn()
    window.addEventListener('keydown', outer)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(s.events).toEqual(['open'])
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(s.events).toEqual(['open', 'close'])
    expect(outer).toHaveBeenCalledTimes(1)
    window.removeEventListener('keydown', outer)
  })

  it('keys: Enter toggles, Up and Down choose neighbours past disabled ones, other arrows are not used', async () => {
    const s = await select()
    s.t.keyFocus.move(1)
    expect(s.t.keyFocus.key('Enter')).toBe(true)
    expect(s.events).toEqual(['open'])
    s.t.keyFocus.key('Enter')
    expect(s.t.keyFocus.key('ArrowLeft')).toBe(false)
    s.t.keyFocus.key('ArrowDown')
    expect(s.model.value).toBe('c')
    await nextTick()
    s.t.keyFocus.key('ArrowDown')
    expect(s.model.value).toBe(4)
    await nextTick()
    // At the end: used (no page scroll), nothing changes.
    expect(s.t.keyFocus.key('ArrowDown')).toBe(true)
    s.t.keyFocus.key('ArrowUp')
    expect(s.model.value).toBe('c')
    s.model.value = undefined
    await nextTick()
    s.t.keyFocus.key('ArrowUp')
    expect(s.model.value).toBe(4)
    s.model.value = undefined
    await nextTick()
    s.t.keyFocus.key('ArrowDown')
    expect(s.model.value).toBe('a')
  })

  it('disabling closes it and keeps it shut; the exposed open and close work', async () => {
    const s = await select()
    s.exposed.value!.open()
    expect(s.events).toEqual(['open'])
    s.exposed.value!.open()
    s.disabled.value = true
    await nextTick()
    expect(s.events).toEqual(['open', 'close'])
    press(s.trigger)
    s.exposed.value!.open()
    expect(s.events).toHaveLength(2)
    s.exposed.value!.close()
    expect(s.events).toHaveLength(2)
  })

  it('opens above the trigger with placement top, over its surrounding layer', async () => {
    const s = await select({ placement: 'top' }, [[RENDER_LAYER, ref(2)]])
    await s.open()
    expect(s.popup().properties.value.anchorY).toBe('bottom')
    expect(s.popup().properties.value.renderOrder).toBe(3)
    const y = s.popup().position.y
    s.t.frame()
    expect(s.popup().position.y).toBe(y)
  })

  it('closes when its trigger is hidden while open, and cleans up on unmount', async () => {
    const s = await select()
    await s.open()
    s.t.byName<UikitComponent>('pick').setProperties({ display: 'none' } as never)
    await s.t.settle().catch(() => {})
    s.t.frame()
    expect(s.events).toEqual(['open', 'close'])
    s.t.unmount()
    expect(s.popup).toThrow()
  })
})
