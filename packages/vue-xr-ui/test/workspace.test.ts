// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Vector3, type Object3D } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount, press } from './helpers/mount'
import { XrWindow } from '../src/components/XrWindow'
import { XrText } from '../src/components/XrText'
import { XR_VIEW, type XrView } from '../src/runtime/context'
import { createWorkspace, XR_WORKSPACE, type WorkspaceWindow, type XrWorkspace } from '../src/runtime/workspace'
import { useXrWorkspace } from '../src/composables/useXrWorkspace'

const view: XrView = { headPosition: (v) => v.set(0, 1.6, 0), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} }

function setup(render: (api: () => XrWorkspace) => ReturnType<typeof h>[]) {
  const registry = createWorkspace(view)
  let api: XrWorkspace | undefined
  const Probe = defineComponent({
    setup() {
      api = useXrWorkspace()
      return () => null
    },
  })
  const t = mount(
    () => [h(Probe), ...render(() => api!)],
    [
      [XR_VIEW, view],
      [XR_WORKSPACE, registry],
    ],
  )
  return { t, registry, api: () => api! }
}

const win = (name: string, extra: Record<string, unknown> = {}) =>
  h(XrWindow, { name, width: 300, height: 120, ...extra }, () => [h(XrText, { name: `${name}-text` }, () => name)])

describe('useXrWorkspace with XrWindow', () => {
  it('lists the windows, makes the last used one active and dims the others', async () => {
    const { t, api } = setup(() => [win('a', { position: [-0.4, 1.4, -1], closable: true }), win('b', { position: [0.4, 1.4, -1], closable: true }), win('plain', { position: [0, 2, -1] })])
    await t.settle()
    const a = t.byName<UikitComponent>('a')
    const b = t.byName<UikitComponent>('b')
    api().activate('b')
    await nextTick()
    expect(api().windows.value.map((w) => [w.name, w.open, w.active])).toEqual([
      ['a', true, false],
      ['b', true, true],
      ['plain', true, false],
    ])
    expect(api().active.value).toBe('b')
    // Only closable windows (a set) dim.
    expect(t.byName<UikitComponent>('plain').properties.value.opacity).not.toBe(0.8)
    expect(a.properties.value.opacity).toBe(0.8)
    expect(b.properties.value.opacity).not.toBe(0.8)
    // A press anywhere in a window makes it active.
    t.sceneDown({ object: t.byName('a-text') } as never)
    await nextTick()
    expect(api().active.value).toBe('a')
    expect(b.properties.value.opacity).toBe(0.8)
    // A press elsewhere changes nothing.
    t.sceneDown({ object: t.scene } as never)
    api().activate('b')
    api().activate('missing')
    await nextTick()
    expect(api().active.value).toBe('b')
    t.unmount()
  })

  it('closes with the close button and opens by name; v-model:open follows', async () => {
    const open = ref(true)
    const onUpdate = vi.fn((v: boolean) => (open.value = v))
    const onClose = vi.fn()
    const { t, api } = setup(() => [
      win('a', { position: [0, 1.4, -1], closable: true }),
      win('b', { position: [0.5, 1.4, -1], closable: true, open: open.value, 'onUpdate:open': onUpdate, onClose }),
    ])
    await t.settle()
    const b = t.byName<UikitComponent>('b')
    const closeOf = (root: Object3D): Object3D => (root.name === 'close' ? root : root.children.map(closeOf).find(Boolean)!)
    press(closeOf(b))
    await nextTick()
    expect(onClose).toHaveBeenCalledOnce()
    expect(onUpdate).toHaveBeenLastCalledWith(false)
    expect(b.properties.value.display).toBe('none')
    // One window open: none dims.
    expect(t.byName<UikitComponent>('a').properties.value.opacity).not.toBe(0.8)
    api().setOpen('b', true)
    await nextTick()
    expect(onUpdate).toHaveBeenLastCalledWith(true)
    expect(b.properties.value.display).toBe('flex')
    expect(api().active.value).toBe('b')
    // The prop closes it too.
    open.value = false
    await nextTick()
    await nextTick()
    expect(b.properties.value.display).toBe('none')
    expect(api().windows.value[1]!.open).toBe(false)
    t.unmount()
  })

  it('opens a window without a position where it does not cover the others', async () => {
    const open = ref(false)
    const { t } = setup(() => [win('a', { position: [0, 1.5, -1.1] }), win('c', { open: open.value })])
    await t.settle()
    open.value = true
    await t.settle()
    t.frame()
    const a = t.byName<UikitComponent>('a').position
    const c = t.byName<UikitComponent>('c').position
    expect(Math.abs(c.x - a.x)).toBeGreaterThan(0.25)
    // Turned to face the viewer.
    expect(Math.sign(t.byName<UikitComponent>('c').rotation.y)).toBe(-Math.sign(c.x))
    t.unmount()
  })

  it('a window opened and placed in one go stays where it was placed', async () => {
    const { t, api } = setup(() => [win('a', { position: [0, 1.5, -1.1] }), win('m', { open: false })])
    await t.settle()
    localStorage.setItem('vue-xr-ui:workspace:m', JSON.stringify({ m: { position: [1, 1.5, -1], yaw: 0, open: true } }))
    expect(api().restore('m')).toBe(true)
    await t.settle()
    t.frame()
    // Not moved again to a free place once laid out.
    expect(t.byName<UikitComponent>('m').position.toArray()).toEqual([1, 1.5, -1].map((v) => expect.closeTo(v, 5)))
    t.unmount()
  })

  it('recenters the open windows in an arc, left to right as they were', async () => {
    const onPlace = vi.fn()
    const { t, api } = setup(() => [win('right', { position: [2, 1, 1], onPlace }), win('left', { position: [-2, 2, 1] }), win('closed', { open: false })])
    await t.settle()
    api().recenter({ distance: 1, height: 0 })
    const left = t.byName<UikitComponent>('left').position
    const right = t.byName<UikitComponent>('right').position
    expect(left.x).toBeLessThan(0)
    expect(right.x).toBeGreaterThan(0)
    expect(left.y).toBeCloseTo(1.6)
    expect(right.z).toBeLessThan(0)
    expect(new Vector3(right.x, 0, right.z).length()).toBeCloseTo(1, 1)
    expect(onPlace).toHaveBeenCalled()
    t.unmount()
  })

  it('saves and restores a layout by name', async () => {
    localStorage.clear()
    const { t, api } = setup(() => [win('a', { position: [0, 1.4, -1] }), win('b', { position: [0.5, 1.4, -1], closable: true })])
    await t.settle()
    expect(api().restore('desk')).toBe(false)
    api().layout('desk')
    api().recenter()
    api().setOpen('b', false)
    expect(t.byName<UikitComponent>('a').position.z).not.toBeCloseTo(-1)
    expect(api().restore('desk')).toBe(true)
    await nextTick()
    expect(t.byName<UikitComponent>('a').position.toArray()).toEqual([0, 1.4, -1].map((v) => expect.closeTo(v, 5)))
    expect(api().windows.value.find((w) => w.name === 'b')!.open).toBe(true)
    api().forget('desk')
    expect(api().restore('desk')).toBe(false)
    localStorage.setItem('vue-xr-ui:workspace:bad', '{')
    expect(api().restore('bad')).toBe(false)
    localStorage.setItem('vue-xr-ui:workspace:odd', '"x"')
    expect(api().restore('odd')).toBe(false)
    localStorage.setItem('vue-xr-ui:workspace:foreign', JSON.stringify({ a: { position: [1, 2] }, b: { position: [0, 1, -2], yaw: 0 } }))
    expect(api().restore('foreign')).toBe(true)
    expect(t.byName<UikitComponent>('a').position.toArray()).toEqual([0, 1.4, -1].map((v) => expect.closeTo(v, 5)))
    expect(t.byName<UikitComponent>('b').position.z).toBeCloseTo(-2)
    t.unmount()
  })
})

describe('createWorkspace', () => {
  const fake = (name: string | undefined, position: Vector3, open = true): WorkspaceWindow & { at: Vector3 } => {
    const w = {
      at: position.clone(),
      isOpen: open,
      name: () => name,
      open: () => w.isOpen,
      setOpen: (o: boolean) => (w.isOpen = o),
      placement: () => ({ position: w.at, yaw: 0 }),
      size: () => [0.3, 0.2] as [number, number],
      place: (p: Vector3) => w.at.copy(p),
    }
    return w
  }

  it('without a view does nothing to place, and keeps unnamed windows out of layouts', () => {
    const ws = createWorkspace(undefined)
    const w = fake(undefined, new Vector3(1, 1, 1))
    const stop = ws.register(w)
    ws.api.recenter()
    expect(w.at.toArray()).toEqual([1, 1, 1])
    expect(ws.freeSpot(w, [0.3, 0.2])).toBeUndefined()
    ws.api.layout('x')
    expect(JSON.parse(localStorage.getItem('vue-xr-ui:workspace:x')!)).toEqual({})
    expect(ws.isActive(w)).toBe(true)
    stop()
    expect(ws.api.windows.value).toEqual([])
  })

  it('finds a free spot beside open windows, and falls back to straight ahead when all is taken', () => {
    const ws = createWorkspace({ ...view, headDirection: (v) => v.set(0, -1, 0) })
    const a = fake('a', new Vector3(0, 1.5, -1.1))
    ws.register(a)
    const spot = ws.freeSpot(fake('n', new Vector3()), [0.3, 0.2])!
    expect(Math.abs(spot.position.x)).toBeGreaterThan(0.25)
    // Two windows as wide as the room, ahead and behind, cover every angle.
    const wide = createWorkspace(view)
    const huge = fake('h', new Vector3(0, 1.5, -0.2))
    huge.size = () => [20, 2]
    const behind = fake('h2', new Vector3(0, 1.5, 0.2))
    behind.size = () => [20, 2]
    wide.register(huge)
    wide.register(behind)
    expect(wide.freeSpot(fake('n', new Vector3()), [0.3, 0.2])!.position.x).toBeCloseTo(0)
  })

  it('hands the active role to the last open window when the active one leaves', () => {
    const ws = createWorkspace(view)
    const a = fake('a', new Vector3())
    const b = fake('b', new Vector3())
    ws.register(a)
    const stopB = ws.register(b)
    expect(ws.api.active.value).toBe('b')
    stopB()
    expect(ws.api.active.value).toBe('a')
    expect(ws.crowded.value).toBe(false)
  })

  it('survives storage that throws', () => {
    const ws = createWorkspace(view)
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    const drop = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('nope')
    })
    expect(() => ws.api.layout('x')).not.toThrow()
    expect(() => ws.api.forget('x')).not.toThrow()
    spy.mockRestore()
    drop.mockRestore()
  })
})

it('useXrWorkspace outside a scene returns an empty workspace', () => {
  const ws = useXrWorkspace()
  expect(ws.windows.value).toEqual([])
  expect(useXrWorkspace()).toBe(ws)
})
