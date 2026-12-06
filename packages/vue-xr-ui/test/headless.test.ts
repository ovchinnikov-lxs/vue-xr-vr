// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Object3D, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { fire, mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrBox } from '../src/components/XrBox'
import { useXrCheckbox, useXrFocusable, useXrPress, useXrSelect, useXrSlider, type XrSelectChoice } from '../src/composables/useXrControls'

const along = (node: UikitComponent, f: number) => {
  node.updateWorldMatrix(true, false)
  return new Vector3(f - 0.5, 0, 0).applyMatrix4(node.matrixWorld)
}

async function render(setup: () => () => unknown) {
  const Probe = defineComponent({ setup })
  const t = mount(() => h(XrPanel, null, () => [h(Probe)]))
  await t.settle()
  return t
}

describe('useXrPress and useXrFocusable', () => {
  it('a custom control: press on release, focus ring, Enter activates, disabled from a ref', async () => {
    const onPress = vi.fn()
    const disabled = ref(false)
    let focused!: { value: boolean }
    const t = await render(() => {
      const box = ref()
      const handlers = useXrPress({ disabled, onPress })
      ;({ focused } = useXrFocusable(box, { disabled, activate: onPress, radius: 4, ringInside: true }))
      return () => h(XrBox, { ref: box, name: 'custom', ui: { width: 50, height: 50, ...handlers } })
    })
    press(t.byName('custom'))
    expect(onPress).toHaveBeenCalledTimes(1)
    t.keyFocus.move(1)
    expect(focused.value).toBe(true)
    t.keyFocus.key('Enter')
    expect(onPress).toHaveBeenCalledTimes(2)
    disabled.value = true
    press(t.byName('custom'))
    expect(onPress).toHaveBeenCalledTimes(2)
  })
})

describe('useXrCheckbox', () => {
  it('toggles, checks from indeterminate, ignores presses while disabled', async () => {
    const value = ref(false)
    const indeterminate = ref(false)
    const disabled = ref(false)
    let api!: ReturnType<typeof useXrCheckbox>
    const t = await render(() => {
      const box = ref()
      api = useXrCheckbox({ target: box, modelValue: value, indeterminate, disabled, onUpdate: (v) => (value.value = v) })
      return () => h(XrBox, { ref: box, name: 'cb', ui: { width: 40, height: 40, ...api.handlers } })
    })
    press(t.byName('cb'))
    expect(value.value).toBe(true)
    indeterminate.value = true
    api.toggle()
    expect(value.value).toBe(true)
    indeterminate.value = false
    t.keyFocus.move(1)
    t.keyFocus.key(' ')
    expect(value.value).toBe(false)
    disabled.value = true
    api.toggle()
    expect(value.value).toBe(false)
  })

  it('works without a target (no focus)', async () => {
    let api!: ReturnType<typeof useXrCheckbox>
    await render(() => ((api = useXrCheckbox({ modelValue: true, onUpdate: () => {} })), () => null))
    expect(api.focused.value).toBe(false)
    expect(api.checked.value).toBe(true)
  })
})

describe('useXrSlider', () => {
  it('drags along its track, snaps, reports one change; arrows step', async () => {
    const value = ref(10)
    const onChange = vi.fn()
    let api!: ReturnType<typeof useXrSlider>
    const t = await render(() => {
      const root = ref()
      const track = ref()
      api = useXrSlider({ target: root, track, modelValue: value, min: 0, max: 50, step: 5, onUpdate: (v) => (value.value = v), onChange })
      return () => h(XrBox, { ref: root, name: 'slider', ui: { width: 200, height: 40, ...api.handlers } }, () => [h(XrBox, { ref: track, name: 'track', ui: { width: 200, height: 8 } })])
    })
    const s = t.byName<UikitComponent>('slider')
    const track = t.byName<UikitComponent>('track')
    fire(s, 'pointerdown', { pointerId: 1, point: along(track, 0.5) })
    expect(api.dragging.value).toBe(true)
    expect(value.value).toBe(25)
    fire(s, 'pointermove', { pointerId: 1, point: along(track, 0.5) })
    fire(s, 'pointerup', { pointerId: 1, point: along(track, 0.81) })
    expect(value.value).toBe(40)
    expect(onChange).toHaveBeenCalledWith(40)
    // Away and back to where it began: no change.
    fire(s, 'pointerdown', { pointerId: 2, point: along(track, 0.8) })
    fire(s, 'pointermove', { pointerId: 2, point: along(track, 0.2) })
    fire(s, 'pointerup', { pointerId: 2, point: along(track, 0.8) })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(api.fraction.value).toBe(0.8)
    t.keyFocus.move(1)
    t.keyFocus.key('ArrowLeft')
    expect(value.value).toBe(35)
    t.keyFocus.key('ArrowUp')
    expect(value.value).toBe(40)
    value.value = 50
    api.stepBy(1)
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('a cancelled drag shows the model again; disabled does nothing; defaults 0..100 by 1', async () => {
    const value = ref(3)
    const disabled = ref(false)
    const onUpdate = vi.fn()
    let api!: ReturnType<typeof useXrSlider>
    const t = await render(() => {
      const root = ref()
      api = useXrSlider({ target: root, modelValue: value, disabled, onUpdate })
      return () => h(XrBox, { ref: root, name: 'slider', ui: { width: 100, height: 20, ...api.handlers } })
    })
    const s = t.byName<UikitComponent>('slider')
    fire(s, 'pointerdown', { pointerId: 1, point: along(s, 0.9) })
    expect(api.value.value).toBe(90)
    fire(s, 'pointercancel', { pointerId: 1 })
    expect(api.value.value).toBe(3)
    expect(api.dragging.value).toBe(false)
    disabled.value = true
    fire(s, 'pointerdown', { pointerId: 2, point: along(s, 0.9) })
    fire(s, 'pointerup', { pointerId: 2, point: along(s, 0.9) })
    expect(onUpdate).toHaveBeenCalledTimes(1)
  })

  it('no track: no drag; a flat range has no fraction', async () => {
    let api!: ReturnType<typeof useXrSlider>
    await render(() => ((api = useXrSlider({ modelValue: 5, min: 5, max: 5, onUpdate: () => {} })), () => null))
    expect(api.fraction.value).toBe(0)
    api.handlers.onPointerDown({ pointerId: 1, point: new Vector3(), object: { setPointerCapture() {} } })
    expect(api.value.value).toBe(5)
    expect(api.focused.value).toBe(false)
  })
})

describe('useXrSelect', () => {
  const choices: XrSelectChoice[] = [
    { label: 'A', value: 'a' },
    { label: 'Off', value: 'off', disabled: true },
    { label: 'B', value: 'b' },
  ]
  async function select(initial?: string) {
    const value = ref<string | number | undefined>(initial)
    const disabled = ref(false)
    let api!: ReturnType<typeof useXrSelect<string | number>>
    const t = await render(() => {
      const trigger = ref()
      const list = ref()
      api = useXrSelect({ target: trigger, inside: [list], modelValue: value, options: choices, disabled, onUpdate: (v) => (value.value = v) })
      return () => [
        h(XrBox, { ref: trigger, name: 'trigger', ui: { width: 100, height: 40, ...api.triggerHandlers } }),
        h(XrBox, { ref: list, name: 'list' }, () => choices.map((c) => h(XrBox, { name: `opt-${c.value}`, ui: { width: 100, height: 40, ...api.optionHandlers(c) } }))),
      ]
    })
    return { t, api: () => api, value, disabled }
  }

  it('opens from its trigger, chooses an option and closes; disabled options are inert', async () => {
    const s = await select('a')
    press(s.t.byName('trigger'))
    expect(s.api().open.value).toBe(true)
    press(s.t.byName('opt-off'))
    expect(s.api().open.value).toBe(true)
    press(s.t.byName('opt-b'))
    expect(s.value.value).toBe('b')
    expect(s.api().open.value).toBe(false)
    expect(s.api().selected.value?.label).toBe('B')
  })

  it('closes on a press outside or Escape; not on a press inside it or a hand over nothing', async () => {
    const s = await select()
    s.api().setOpen(true)
    s.t.sceneDown({ pointerId: 1, object: s.t.byName('opt-a') } as never)
    s.t.sceneDown({ pointerId: 1, object: Object.assign(new Object3D(), { isVoidObject: true }), details: { type: 'sphere' } } as never)
    expect(s.api().open.value).toBe(true)
    s.t.sceneDown({ pointerId: 1, object: new Object3D() } as never)
    expect(s.api().open.value).toBe(false)
    s.api().setOpen(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(s.api().open.value).toBe(false)
  })

  it('keys: Enter toggles, Up and Down step past disabled choices, others are not used', async () => {
    const s = await select()
    s.t.keyFocus.move(1)
    s.t.keyFocus.key('Enter')
    expect(s.api().open.value).toBe(true)
    expect(s.t.keyFocus.key('ArrowLeft')).toBe(false)
    s.t.keyFocus.key('ArrowDown')
    expect(s.value.value).toBe('a')
    await nextTick()
    s.t.keyFocus.key('ArrowDown')
    expect(s.value.value).toBe('b')
    s.value.value = undefined
    s.t.keyFocus.key('ArrowUp')
    expect(s.value.value).toBe('b')
    await nextTick()
    s.t.keyFocus.key('ArrowUp')
    expect(s.value.value).toBe('a')
  })

  it('disabling closes it and keeps it shut; choosing a disabled choice directly does nothing', async () => {
    const s = await select()
    s.api().setOpen(true)
    s.disabled.value = true
    await nextTick()
    expect(s.api().open.value).toBe(false)
    s.api().setOpen(true)
    expect(s.api().open.value).toBe(false)
    s.api().choose(choices[1]!)
    expect(s.value.value).toBeUndefined()
    s.t.unmount()
  })
})
