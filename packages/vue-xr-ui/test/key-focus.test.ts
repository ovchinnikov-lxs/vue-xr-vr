import { describe, expect, it, vi } from 'vitest'
import { Object3D } from 'three'
import { createKeyFocus, type Focusable } from '../src/runtime/focus'
import { createFocusScope } from '../src/runtime/modal'

function setup(wrap = false) {
  const scene = new Object3D()
  const window = new Object3D()
  const dialog = new Object3D()
  scene.add(window, dialog)
  const scope = createFocusScope()
  const home = vi.fn()
  const focus = createKeyFocus(scene, scope, home, () => wrap)
  const control = (parent: Object3D, extra: Partial<Focusable> = {}) => {
    const node = new Object3D()
    parent.add(node)
    const f: Focusable = { node, disabled: () => false, activate: vi.fn(), ...extra }
    focus.register(f)
    return f
  }
  return { scene, window, dialog, scope, focus, home, control }
}

describe('key focus', () => {
  it('Tab goes through controls in scene order, and off the end on a page', () => {
    const { window, focus, control, home } = setup()
    const a = control(window)
    const b = control(window)
    expect(focus.move(1)).toBe(true)
    expect(focus.current.value).toBe(a)
    expect(focus.visible.value).toBe(true)
    expect(home).toHaveBeenCalled()
    focus.move(1)
    expect(focus.current.value).toBe(b)
    expect(focus.move(1)).toBe(false)
    expect(focus.current.value).toBeUndefined()
  })

  it('wraps in a session, and Shift+Tab goes back', () => {
    const { window, focus, control } = setup(true)
    const a = control(window)
    const b = control(window)
    focus.move(-1)
    expect(focus.current.value).toBe(b)
    focus.move(1)
    expect(focus.current.value).toBe(a)
  })

  it('skips disabled and hidden controls', () => {
    const { window, focus, control } = setup()
    control(window, { disabled: () => true })
    const hidden = control(window)
    hidden.node.visible = false
    const c = control(window)
    focus.move(1)
    expect(focus.current.value).toBe(c)
  })

  it('stays inside the topmost dialog, wrapping even on a page', () => {
    const { window, dialog, scope, focus, control } = setup()
    control(window)
    const ok = control(dialog)
    const cancel = control(dialog)
    scope.openModal(dialog)
    focus.move(1)
    expect(focus.current.value).toBe(ok)
    focus.move(1)
    focus.move(1)
    expect(focus.current.value).toBe(ok)
    expect(focus.current.value).not.toBe(cancel)
  })

  it('Enter activates only a shown control after keyboard use', () => {
    const { window, dialog, scope, focus, control } = setup()
    const a = control(window)
    expect(focus.key('Enter')).toBe(false)
    focus.move(1)
    expect(focus.key('Enter')).toBe(true)
    expect(a.activate).toHaveBeenCalledTimes(1)
    // Behind a dialog: no.
    scope.openModal(dialog)
    expect(focus.key(' ')).toBe(false)
    expect(a.activate).toHaveBeenCalledTimes(1)
  })

  it('a press moves focus to the pressed control', () => {
    const { window, focus, control } = setup()
    control(window)
    const b = control(window)
    const inner = new Object3D()
    b.node.add(inner)
    focus.notePress(inner)
    expect(focus.current.value).toBe(b)
  })

  it('forgets a control that unmounts', () => {
    const { window, focus } = setup()
    const node = new Object3D()
    window.add(node)
    const f: Focusable = { node, disabled: () => false }
    const unregister = focus.register(f)
    focus.move(1)
    unregister()
    expect(focus.current.value).toBeUndefined()
  })
})

describe('scrollIntoView', () => {
  const sig = <T>(value: T) => ({ value, peek: () => value })
  /** A 100 dmm tall list showing rows of 40 dmm, row `index` focused. */
  function list(index: number, scrollY: number) {
    const container = Object.assign(new Object3D(), {
      size: sig<[number, number]>([200, 100]),
      relativeCenter: sig<[number, number]>([0, 0]),
      borderInset: sig<[number, number, number, number]>([0, 0, 0, 0]),
      maxScrollPosition: sig<[number?, number?]>([undefined, 300]),
      scrollPosition: { value: [0, scrollY] as [number, number], peek() { return this.value } },
      properties: sig({ overflow: 'scroll' }),
    })
    // Content is 400 dmm tall (10 rows); a row's centre is relative to the container's centre, y up.
    const row = Object.assign(new Object3D(), {
      size: sig<[number, number]>([200, 40]),
      relativeCenter: sig<[number, number]>([0, -(index * 40 + 20 - 50)]),
    })
    container.add(row)
    return { container, row }
  }

  it('scrolls down to a row below the view, and up to one above', async () => {
    const { scrollIntoView } = await import('../src/runtime/focus')
    const below = list(5, 0) // rows 200..240
    scrollIntoView(below.row)
    expect(below.container.scrollPosition.value[1]).toBe(240 + 4 - 100)
    const above = list(1, 200) // rows 40..80
    scrollIntoView(above.row)
    expect(above.container.scrollPosition.value[1]).toBe(40 - 4)
  })

  it('leaves a row that is already in view alone', async () => {
    const { scrollIntoView } = await import('../src/runtime/focus')
    const shown = list(1, 0)
    scrollIntoView(shown.row)
    expect(shown.container.scrollPosition.value[1]).toBe(0)
  })
})
