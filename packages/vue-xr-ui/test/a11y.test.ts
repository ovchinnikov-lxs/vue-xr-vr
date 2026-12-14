// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Object3D } from 'three'
import { createKeyFocus, type Focusable } from '../src/runtime/focus'
import { createFocusScope } from '../src/runtime/modal'
import { announcement, createScreenReaderMirror, describeControl, type ScreenReaderMirror, type XrAccessibleInfo } from '../src/runtime/a11y'
import { mount } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrButton } from '../src/components/XrButton'
import { XrCheckbox } from '../src/components/XrCheckbox'
import { XrToggle } from '../src/components/XrToggle'
import { XrSlider } from '../src/components/XrSlider'
import { XrTabs } from '../src/components/XrTabs'
import { XrTextField } from '../src/components/XrTextField'
import { XrNumberInput } from '../src/components/XrNumberInput'

let mirror: ScreenReaderMirror | undefined
afterEach(() => {
  mirror?.dispose()
  mirror = undefined
  document.body.innerHTML = ''
})

function setup() {
  const scene = new Object3D()
  const window = new Object3D()
  const dialog = new Object3D()
  scene.add(window, dialog)
  const scope = createFocusScope()
  const focus = createKeyFocus(scene, scope, () => {}, () => false)
  const control = (parent: Object3D, extra: Partial<Focusable> = {}) => {
    const node = new Object3D()
    parent.add(node)
    const f: Focusable = { node, disabled: () => false, activate: vi.fn(), ...extra }
    focus.register(f)
    return f
  }
  const host = document.createElement('div')
  document.body.append(host)
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  document.body.append(canvas)
  mirror = createScreenReaderMirror(focus, { host, canvas, label: () => 'Settings', interval: 60_000 })
  const items = () => [...mirror!.root.querySelectorAll('[role=group] > *')] as HTMLElement[]
  const status = () => mirror!.root.querySelector('[role=status]')!.textContent
  return { scene, window, dialog, scope, focus, control, items, status, canvas, mirror: mirror! }
}

describe('screen-reader mirror', () => {
  it('mirrors controls in Tab order with role, name and state', () => {
    const { window, control, items, mirror } = setup()
    const on = { value: true }
    control(window, { describe: () => ({ role: 'switch', label: 'Wi-Fi', checked: on.value }) })
    control(window, { describe: () => ({ role: 'slider', label: 'Volume', value: 40, min: 0, max: 100 }) })
    control(window, { disabled: () => true, describe: () => ({ role: 'button', label: 'Delete' }) })
    mirror.sync()
    expect(mirror.root.querySelector('[role=group]')!.getAttribute('aria-label')).toBe('Settings')
    const [wifi, volume, del] = items()
    expect(wifi!.getAttribute('role')).toBe('switch')
    expect(wifi!.getAttribute('aria-label')).toBe('Wi-Fi')
    expect(wifi!.getAttribute('aria-checked')).toBe('true')
    expect(volume!.getAttribute('aria-valuenow')).toBe('40')
    expect(volume!.getAttribute('aria-valuemax')).toBe('100')
    expect(del!.getAttribute('aria-disabled')).toBe('true')
    on.value = false
    mirror.sync()
    expect(items()[0]).toBe(wifi)
    expect(wifi!.getAttribute('aria-checked')).toBe('false')
  })

  it('drops hidden controls and those behind a dialog', () => {
    const { window, dialog, scope, control, items, mirror } = setup()
    const a = control(window, { describe: () => ({ role: 'button', label: 'A' }) })
    control(dialog, { describe: () => ({ role: 'button', label: 'OK' }) })
    mirror.sync()
    expect(items().map((e) => e.getAttribute('aria-label'))).toEqual(['A', 'OK'])
    scope.openModal(dialog)
    mirror.sync()
    expect(items().map((e) => e.getAttribute('aria-label'))).toEqual(['OK'])
    scope.closeModal(dialog)
    a.node.visible = false
    mirror.sync()
    expect(items().map((e) => e.getAttribute('aria-label'))).toEqual(['OK'])
  })

  it('a click presses the control; focus moves key focus to it; keys reach it', () => {
    const { window, focus, control, items, mirror } = setup()
    const arrow = vi.fn(() => true)
    const a = control(window, { describe: () => ({ role: 'button', label: 'A' }) })
    const s = control(window, { arrow, describe: () => ({ role: 'slider', label: 'S', value: 1 }) })
    mirror.sync()
    const [ea, es] = items()
    ea!.click()
    expect(a.activate).toHaveBeenCalledTimes(1)
    es!.focus()
    expect(focus.current.value).toBe(s)
    expect(focus.visible.value).toBe(true)
    es!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(arrow).toHaveBeenCalledWith('ArrowRight')
  })

  it('is quiet while the canvas does not have focus', async () => {
    const { window, focus, control, status } = setup()
    control(window, { describe: () => ({ role: 'button', label: 'A' }) })
    focus.move(1)
    await nextTick()
    expect(status()).toBe('')
  })

  it('keeps the focused element in place when a control before it goes', () => {
    const { window, control, items, mirror } = setup()
    const a = control(window, { describe: () => ({ role: 'button', label: 'A' }) })
    control(window, { describe: () => ({ role: 'button', label: 'B' }) })
    mirror.sync()
    const b = items()[1]!
    b.focus()
    a.node.visible = false
    mirror.sync()
    expect(items()).toEqual([b])
    expect(document.activeElement).toBe(b)
  })

  it('follows key focus to the neighbour an arrow moved it to, and hides the ring on leaving', () => {
    const { window, focus, control, items, mirror } = setup()
    let other: Focusable | undefined
    const a = control(window, {
      describe: () => ({ role: 'tab', label: 'A' }),
      arrow: () => (focus.set(other), true),
    })
    other = control(window, { describe: () => ({ role: 'tab', label: 'B' }) })
    mirror.sync()
    const [ea, eb] = items()
    ea!.focus()
    expect(focus.current.value).toBe(a)
    ea!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(eb)
    const outside = document.createElement('button')
    document.body.append(outside)
    outside.focus()
    expect(focus.visible.value).toBe(false)
  })

  it('focuses a text field on a press, even when it is current already', () => {
    const { window, focus, control, items, mirror } = setup()
    const f = control(window, { focus: vi.fn(), describe: () => ({ role: 'textbox', label: 'Name' }) })
    mirror.sync()
    focus.note(f)
    items()[0]!.click()
    expect(f.focus).toHaveBeenCalled()
  })

  it('does not press a disabled control', () => {
    const { window, control, items, mirror } = setup()
    const a = control(window, { disabled: () => true })
    mirror.sync()
    items()[0]!.click()
    expect(a.activate).not.toHaveBeenCalled()
  })

  it('reads out the control key focus reaches while the canvas has focus, and its state changes', async () => {
    const { window, focus, control, status, canvas, mirror } = setup()
    const on = { value: false }
    control(window, { describe: () => ({ role: 'checkbox', label: 'Agree', checked: on.value }) })
    canvas.focus()
    focus.move(1)
    await nextTick()
    expect(status()).toBe('Agree, checkbox, not checked')
    on.value = true
    mirror.sync()
    expect(status()).toBe('Agree, checkbox, checked')
  })

  it('formats every kind of state', () => {
    const node = new Object3D()
    const say = (info: XrAccessibleInfo, disabled = false) =>
      announcement(describeControl({ node, disabled: () => disabled, describe: () => info }))
    expect(say({ role: 'switch', label: 'Wi-Fi', checked: true })).toBe('Wi-Fi, switch, on')
    expect(say({ role: 'checkbox', label: 'All', checked: 'mixed' })).toBe('All, checkbox, mixed')
    expect(say({ role: 'tab', label: 'Home', selected: true })).toBe('Home, tab, selected')
    expect(say({ role: 'combobox', label: 'Size', expanded: false, valueText: 'Large' })).toBe('Size, pop-up button, collapsed, Large')
    expect(say({ role: 'button', label: 'Save' }, true)).toBe('Save, button, dimmed')
  })
})

describe('components describe themselves', () => {
  const inPanel = async (content: () => unknown) => {
    const t = mount(() => h(XrPanel, null, () => content() as never))
    await t.settle()
    return t
  }
  const info = (t: Awaited<ReturnType<typeof inPanel>>) => t.keyFocus.controls().map((f) => announcement(describeControl(f)))

  it('names controls by their text, or by aria-label', async () => {
    const on = ref(true)
    const t = await inPanel(() => [
      h(XrButton, { label: 'Save' }),
      h(XrButton, { icon: '<svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg>', 'aria-label': 'Close' }),
      h(XrCheckbox, { label: 'Agree', modelValue: true, indeterminate: false }),
      h(XrToggle, { label: 'Wi-Fi', modelValue: on.value }),
      h(XrSlider, { 'aria-label': 'Volume', modelValue: 30, min: 0, max: 50 }),
      h(XrTabs, { modelValue: 'b', options: ['a', 'b'] }),
      h(XrTextField, { placeholder: 'Name', modelValue: 'Ann' }),
      h(XrTextField, { placeholder: 'Password', type: 'password', modelValue: 'secret' }),
    ])
    expect(info(t)).toEqual([
      'Save, button',
      'Close, button',
      'Agree, checkbox, checked',
      'Wi-Fi, switch, on',
      'Volume, slider, 30',
      'a, tab',
      'b, tab, selected',
      'Name, text field, Ann',
      'Password, text field',
    ])
    on.value = false
    await t.settle()
    expect(info(t)[3]).toBe('Wi-Fi, switch, off')
  })

  it("names XrNumberInput's stepper buttons, which step on Enter", async () => {
    const guests = ref(2)
    const t = await inPanel(() => [h(XrNumberInput, { 'aria-label': 'Guests', modelValue: guests.value, min: 1, max: 8, 'onUpdate:modelValue': (v: number) => (guests.value = v) })])
    expect(info(t)).toEqual(['Decrease, button', 'Guests, text field, 2', 'Increase, button'])
    t.keyFocus.move(1)
    t.keyFocus.move(1)
    t.keyFocus.move(1)
    expect(t.keyFocus.key('Enter')).toBe(true)
    expect(guests.value).toBe(3)
  })
})
