// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, shallowRef, type VNodeChild } from 'vue'
import { Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme } from '@vue-xr-ui/tokens'
import { fire, mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrTextField } from '../src/components/XrTextField'
import { XrNumberInput } from '../src/components/XrNumberInput'
import { XrButton } from '../src/components/XrButton'
import { XR_CONTROLLER } from '../src/runtime/context'

async function inPanel(content: () => VNodeChild, appProvides: Array<[unknown, unknown]> = []) {
  const t = mount(() => h(XrPanel, null, () => content()), [], appProvides)
  await t.settle()
  return t
}
const p = (node: UikitComponent) => node.properties.value as Record<string, unknown>
const inputOf = (field: UikitComponent) => field.children.find((c) => c.constructor.name === 'FieldInput') as UikitComponent & { element: HTMLInputElement; hasFocus: { peek(): boolean } }
const key = (el: HTMLElement, k: string, extra: KeyboardEventInit = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }))

describe('XrTextField', () => {
  async function field(extra: Record<string, unknown> = {}, initial: string | undefined = 'hello') {
    const model = ref(initial)
    const events: string[] = []
    const t = await inPanel(() => [
      h(XrButton, { name: 'before', label: 'b' }),
      h(XrTextField, {
        name: 'f',
        modelValue: model.value,
        'onUpdate:modelValue': (v: string) => (model.value = v),
        onSubmit: (v: string) => events.push(`submit:${v}`),
        onFocus: () => events.push('focus'),
        onBlur: () => events.push('blur'),
        ...extra,
      }),
      h(XrButton, { name: 'after', label: 'a' }),
    ])
    const f = t.byName<UikitComponent>('f')
    return { t, f, input: inputOf(f), model, events, target: () => t.focusScope.activeTextTarget.value! }
  }

  it('Tab focuses it; the keyboard types at the caret, deletes back, and Enter submits', async () => {
    const r = await field()
    r.t.keyFocus.move(1)
    r.t.keyFocus.move(1)
    expect(r.events).toEqual(['focus'])
    expect(document.activeElement).toBe(r.input.element)
    await nextTick()
    expect(p(r.f).borderColor).toBe(darkTheme.colors.primary)
    r.target().insert('!')
    expect(r.model.value).toBe('hello!')
    await nextTick()
    r.target().deleteBackward()
    await nextTick()
    r.target().deleteBackward()
    await nextTick()
    expect(r.model.value).toBe('hell')
    expect(r.target().textBeforeCaret()).toBe('hell')
    r.target().submit()
    key(r.input.element, 'Enter')
    expect(r.events.filter((e) => e.startsWith('submit'))).toEqual(['submit:hell', 'submit:hell'])
  })

  it('deletes a selection, a whole emoji, and nothing at the start', async () => {
    const r = await field({}, 'a😀')
    r.t.keyFocus.move(1)
    r.t.keyFocus.move(1)
    r.target().deleteBackward()
    expect(r.model.value).toBe('a')
    await nextTick()
    r.input.element.setSelectionRange(0, 1)
    r.target().deleteBackward()
    expect(r.model.value).toBe('')
    await nextTick()
    r.target().deleteBackward()
    expect(r.model.value).toBe('')
  })

  it('Tab and Shift+Tab inside the input move through the scene; past the end it hands over to the page', async () => {
    const r = await field()
    r.t.keyFocus.move(1)
    r.t.keyFocus.move(1)
    key(r.input.element, 'Tab')
    expect(r.t.keyFocus.current.value?.node).toBe(r.t.byName('after'))
    expect(r.events).toContain('blur')
    r.t.keyFocus.move(-1)
    key(r.input.element, 'Tab', { shiftKey: true })
    expect(r.t.keyFocus.current.value?.node).toBe(r.t.byName('before'))
    // Modified Tab is not ours.
    r.t.keyFocus.move(1)
    key(r.input.element, 'Tab', { ctrlKey: true })
    expect(r.t.keyFocus.current.value?.node).toBe(r.f)
    key(r.input.element, 'Tab')
    key(r.input.element, 'Tab')
    expect(r.t.keyFocus.current.value).toBeUndefined()
  })

  it('a press on the padding focuses at the end of the text', async () => {
    vi.useFakeTimers()
    const r = await field()
    fire(r.f, 'pointerdown', { pointerId: 9 })
    vi.runAllTimers()
    fire(r.f, 'pointerup', { pointerId: 9 })
    expect(r.input.hasFocus.peek()).toBe(true)
    expect(r.input.element.selectionStart).toBe(5)
    // Already focused: a second press leaves the caret alone.
    fire(r.f, 'pointerdown', { pointerId: 10 })
    fire(r.f, 'pointercancel', { pointerId: 10 })
    vi.useRealTimers()
  })

  it('keeps its own value without v-model; disabled ignores presses and typing', async () => {
    const t = await inPanel(() => [h(XrTextField, { name: 'own', placeholder: 'Name', type: 'password' }), h(XrTextField, { name: 'off', disabled: true, modelValue: 'x' })])
    t.keyFocus.move(1)
    const own = t.focusScope.activeTextTarget.value!
    own.insert('abc')
    expect(own.textBeforeCaret()).toBe('abc')
    const off = t.byName<UikitComponent>('off')
    expect(p(off).backgroundColor).toBe(darkTheme.colors.disabled)
    fire(off, 'pointerdown', { pointerId: 2 })
    expect(inputOf(off).hasFocus.peek()).toBe(false)
  })

  it('a field behind an open dialog gives focus straight back', async () => {
    const r = await field()
    const dialog = new (await import('three')).Object3D()
    r.t.scene.add(dialog)
    r.t.focusScope.openModal(dialog)
    fire(r.f, 'pointerdown', { pointerId: 3 })
    ;(r.input as unknown as { focusNow(): void }).focusNow()
    expect(r.input.hasFocus.peek()).toBe(false)
    expect(r.events).not.toContain('focus')
  })

  describe('with the headset system keyboard', () => {
    function fakeSession() {
      const listeners = new Map<string, Set<() => void>>()
      return {
        visibilityState: 'visible' as XRVisibilityState,
        isSystemKeyboardSupported: true,
        addEventListener: (type: string, cb: () => void) => (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(cb),
        removeEventListener: (type: string, cb: () => void) => listeners.get(type)?.delete(cb),
        emit: (type: string) => listeners.get(type)?.forEach((cb) => cb()),
        count: (type: string) => listeners.get(type)?.size ?? 0,
      }
    }
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('focuses on the session select (user activation), not on the press', async () => {
      const session = fakeSession()
      const controller = { session: shallowRef(session as unknown as XRSession), systemKeyboard: ref(true) }
      const model = ref('hi')
      const t = mount(() => h(XrPanel, null, () => [h(XrTextField, { name: 'f', modelValue: model.value })]), [], [[XR_CONTROLLER, controller]])
      await t.settle()
      const f = t.byName<UikitComponent>('f')
      const input = inputOf(f)
      expect(session.count('select')).toBe(1)
      fire(f, 'pointerdown', { pointerId: 1 })
      vi.runAllTimers()
      expect(input.hasFocus.peek()).toBe(false)
      session.emit('select')
      expect(input.hasFocus.peek()).toBe(true)
      fire(f, 'pointerup', { pointerId: 1 })

      // Keyboard closed (session back to visible): drop focus so the next tap reopens it.
      session.visibilityState = 'visible-blurred'
      session.emit('visibilitychange')
      session.visibilityState = 'visible'
      session.emit('visibilitychange')
      expect(input.hasFocus.peek()).toBe(false)

      // A quick tap: the release came before uikit's deferred focus: focus on the spot.
      fire(f, 'pointerdown', { pointerId: 2 })
      fire(f, 'pointerup', { pointerId: 2 })
      vi.runAllTimers()
      expect(input.hasFocus.peek()).toBe(true)

      // Focused while the keyboard is up (session blurred): a press keeps the focus.
      session.visibilityState = 'visible-blurred'
      fire(f, 'pointerdown', { pointerId: 3 })
      fire(f, 'pointerup', { pointerId: 3 })
      vi.runAllTimers()
      expect(input.hasFocus.peek()).toBe(true)
      // Focused with the keyboard closed: a fresh focus reopens it.
      session.visibilityState = 'visible'
      input.focus()
      fire(f, 'pointerup', { pointerId: 4 })
      expect(input.hasFocus.peek()).toBe(true)

      // A cancelled press leaves no request behind.
      input.blur()
      fire(f, 'pointerdown', { pointerId: 5 })
      vi.runAllTimers()
      fire(f, 'pointercancel', { pointerId: 5 })
      session.emit('select')
      expect(input.hasFocus.peek()).toBe(false)

      controller.systemKeyboard.value = false
      await nextTick()
      expect(session.count('select')).toBe(0)
      t.unmount()
    })
  })
})

describe('XrNumberInput', () => {
  async function number(extra: Record<string, unknown> = {}, ...rest: [number?]) {
    const model = ref(rest.length ? rest[0] : 5)
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrNumberInput, { name: 'n', modelValue: model.value, 'onUpdate:modelValue': (v: number) => (model.value = v), onChange, ...extra })])
    const field = t.byName<UikitComponent>('field')
    return {
      t,
      model,
      onChange,
      minus: t.byName<UikitComponent>('decrement'),
      plus: t.byName<UikitComponent>('increment'),
      field,
      shown: () => String(inputOf(field).properties.value.value),
    }
  }

  it('steps with the buttons and shows the value at the step precision', async () => {
    const r = await number({ step: 0.5, suffix: 'kg' })
    expect(r.shown()).toBe('5.0')
    press(r.plus)
    expect(r.model.value).toBe(5.5)
    await nextTick()
    press(r.minus)
    await nextTick()
    press(r.minus)
    await nextTick()
    expect(r.model.value).toBe(4.5)
    expect(r.onChange).toHaveBeenCalledTimes(3)
  })

  it('clamps at min and max and disables the button there', async () => {
    const r = await number({ min: 0, max: 6 })
    press(r.plus)
    await nextTick()
    expect(r.model.value).toBe(6)
    expect(p(r.plus).backgroundColor).toBe(darkTheme.colors.disabled)
    press(r.plus)
    expect(r.onChange).toHaveBeenCalledTimes(1)
  })

  it('without a value the first press lands on the start: min, else 0 capped by max', async () => {
    const a = await number({ min: 3 }, undefined)
    press(a.plus)
    expect(a.model.value).toBe(3)
    const b = await number({ max: -2 }, undefined)
    press(b.minus)
    expect(b.model.value).toBe(-2)
    const c = await number({}, undefined)
    expect(c.shown()).toBe('')
    press(c.plus)
    expect(c.model.value).toBe(0)
  })

  it('holding repeats from the clock, and stops at the limit', async () => {
    vi.useFakeTimers()
    const r = await number({ max: 9, precision: 0 }, 0)
    r.plus.dispatchEvent({ type: 'pointerdown', pointerId: 1, point: new Vector3(), object: { setPointerCapture() {} } } as never)
    vi.advanceTimersByTime(450 + 90 * 3)
    const held = r.model.value!
    expect(held).toBeGreaterThanOrEqual(3)
    r.plus.dispatchEvent({ type: 'pointerup', pointerId: 1, point: new Vector3(), object: { setPointerCapture() {} } } as never)
    // The release after a hold is not one more step.
    expect(r.model.value).toBe(held)
    r.plus.dispatchEvent({ type: 'pointerdown', pointerId: 2, point: new Vector3(), object: { setPointerCapture() {} } } as never)
    vi.advanceTimersByTime(5000)
    expect(r.model.value).toBe(9)
    r.plus.dispatchEvent({ type: 'pointercancel', pointerId: 2 } as never)
    vi.useRealTimers()
  })

  it('typed text commits on blur or Enter: parsed with a comma, rejected when not a number', async () => {
    const r = await number({ step: 0.1 }, 1)
    r.t.keyFocus.move(1)
    r.t.keyFocus.move(1)
    r.t.keyFocus.move(1)
    const target = r.t.focusScope.activeTextTarget.value!
    for (let i = 0; i < 3; i++) target.deleteBackward()
    target.insert('2,25')
    // While editing, a value change from outside does not overwrite the text.
    r.model.value = 7
    await nextTick()
    target.submit()
    expect(r.model.value).toBe(2.3)
    await nextTick()
    for (let i = 0; i < 4; i++) target.deleteBackward()
    target.insert('abc')
    target.blur!()
    await nextTick()
    expect(r.model.value).toBe(2.3)
    expect(r.shown()).toBe('2.3')
  })

  it('disabled: nothing steps', async () => {
    const r = await number({ disabled: true, step: 1e-7 })
    press(r.plus)
    expect(r.onChange).not.toHaveBeenCalled()
    expect(r.shown()).toBe('5.0000000')
  })
})
