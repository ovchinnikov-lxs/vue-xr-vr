// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { BoxGeometry, Group, Mesh, Object3D, Quaternion, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount } from './helpers/mount'
import { XrArc } from '../src/components/XrArc'
import { XrPanel } from '../src/components/XrPanel'
import { XrWindow } from '../src/components/XrWindow'
import { XR_VIEW, type XrView } from '../src/runtime/context'
import { createWorkspace, XR_WORKSPACE } from '../src/runtime/workspace'

const view: XrView = { headPosition: (v) => v.set(0, 1.6, 0), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} }
const flat = (o: Object3D) => Math.hypot(o.position.x, o.position.z)

describe('XrArc', () => {
  it('lays its children side by side on the arc, facing the centre, and re-arranges on change', async () => {
    const names = ref(['a', 'b', 'c'])
    const facing = ref<'center' | 'forward'>('center')
    const onArrange = vi.fn()
    const t = mount(
      () =>
        h(XrArc, { radius: 1.2, height: 1.4, facing: facing.value, onArrange }, () => [
          ...names.value.map((n) => h(XrPanel, { key: n, name: n, width: 200, height: 100 })),
          h(XrWindow, { key: 'w', name: 'w', width: 200 }),
        ]),
      [[XR_VIEW, view]],
    )
    const group = t.groups()[0] as Group
    const attach = () => {
      for (const root of t.roots()) if (root.parent !== group) group.add(root)
    }
    attach()
    // An empty object takes no place on the arc.
    group.add(new Object3D())
    await t.settle()
    t.frame()
    expect(onArrange).toHaveBeenLastCalledWith(4)
    const [a, b, c] = ['a', 'b', 'c'].map((n) => t.byName<UikitComponent>(n))
    const w = t.byName<UikitComponent>('w')
    for (const o of [a!, b!, c!, w]) {
      expect(flat(o)).toBeCloseTo(1.2)
      expect(o.position.y).toBeCloseTo(1.4)
      expect(o.rotation.y).toBeCloseTo(-Math.atan2(o.position.x, -o.position.z))
    }
    expect(a!.position.x).toBeLessThan(b!.position.x)
    expect(b!.position.x).toBeLessThan(c!.position.x)
    // Centred straight ahead.
    expect(a!.position.x + w.position.x).toBeCloseTo(0, 1)
    // Nothing changed: not placed again.
    onArrange.mockClear()
    t.frame()
    expect(onArrange).not.toHaveBeenCalled()

    names.value = ['a', 'b', 'c', 'd']
    await nextTick()
    attach()
    await t.settle()
    t.frame()
    expect(onArrange).toHaveBeenLastCalledWith(5)
    expect(flat(t.byName('d'))).toBeCloseTo(1.2)

    facing.value = 'forward'
    await nextTick()
    t.frame()
    expect(a!.rotation.y).toBe(0)
    t.unmount()
  })

  it('lets a window go once it is placed by hand, and skips hidden children', async () => {
    const open = ref(true)
    const t = mount(
      () =>
        h(XrArc, { radius: 1 }, () => [
          h(XrPanel, { name: 'a', width: 200, height: 100 }),
          h(XrPanel, { name: 'b', width: 200, height: 100 }),
          h(XrWindow, { name: 'w', width: 200, open: open.value, closable: true }),
        ]),
      [[XR_VIEW, view]],
    )
    const group = t.groups()[0] as Group
    for (const root of t.roots()) group.add(root)
    const mesh = new Mesh(new BoxGeometry(0.3, 0.3, 0.3))
    group.add(mesh)
    await t.settle()
    t.frame()
    const a = t.byName<UikitComponent>('a')
    const w = t.byName<UikitComponent>('w')
    expect(flat(mesh)).toBeCloseTo(1)
    const withWindow = a.position.x
    open.value = false
    await nextTick()
    t.frame()
    // The window is hidden: the others close the gap.
    expect(a.position.x).toBeGreaterThan(withWindow)
    open.value = true
    await t.settle()
    t.frame()
    expect(a.position.x).toBeCloseTo(withWindow)

    // Carry the window off: it leaves the arc for good.
    const handle = t.byName<Object3D>('handle')
    handle.dispatchEvent({ type: 'pointerdown', pointerId: 7, point: w.position.clone(), object: { setPointerCapture() {}, releasePointerCapture() {} }, stopPropagation() {} } as never)
    const to = w.position.clone().setY(2)
    handle.dispatchEvent({ type: 'pointermove', pointerId: 7, point: to, object: {}, stopPropagation() {} } as never)
    handle.dispatchEvent({ type: 'pointerup', pointerId: 7, point: to, object: { releasePointerCapture() {} }, stopPropagation() {} } as never)
    t.frame()
    const put = w.position.clone()
    expect(put.y).toBeCloseTo(2, 1)
    t.frame()
    expect(w.position.equals(put)).toBe(true)
    expect(a.position.x).toBeGreaterThan(withWindow)
    t.unmount()
  })

  it('places only its own children; a window placed in a turned arc keeps its world yaw', async () => {
    const registry = createWorkspace(view)
    const t = mount(
      () => h(XrArc, { radius: 1, rotation: [0, Math.PI, 0] }, () => [h(XrPanel, { name: 'a', width: 200, height: 100 }), h(XrWindow, { name: 'deep', width: 200 }), h(XrWindow, { name: 'w', width: 200 })]),
      [
        [XR_VIEW, view],
        [XR_WORKSPACE, registry],
      ],
    )
    const group = t.groups()[0] as Group
    group.add(t.byName('a'))
    group.add(t.byName('w'))
    // "deep" sits in another group inside the arc: not the arc's to place.
    const inner = new Group()
    group.add(inner)
    inner.add(t.byName('deep'))
    await t.settle()
    t.frame()
    await nextTick()
    expect(t.byName<UikitComponent>('deep').position.toArray()).toEqual([0, 1.4, -1])
    registry.api.recenter()
    const w = t.byName<UikitComponent>('w')
    w.updateMatrixWorld(true)
    const facing = new Vector3(0, 0, 1).applyQuaternion(w.getWorldQuaternion(new Quaternion()))
    // In front of the viewer (-z) and facing them (+z).
    expect(facing.z).toBeGreaterThan(0.9)
    expect(registry.api.windows.value.length).toBe(2)
    t.unmount()
  })
})
