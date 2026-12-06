import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, shallowRef } from 'vue'
import { Matrix4, Object3D, Vector2, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { mount } from './helpers/mount'
import { XrWindow } from '../src/components/XrWindow'
import { XR_CONTROLLER, XR_PLANES, XR_VIEW, type XRStore, type XrView } from '../src/runtime/context'
import type { XrPlane } from '../src/runtime/planes'

const view = (head = new Vector3(0, 1.6, 0)): XrView => ({ headPosition: (v) => v.copy(head), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} })
const wall = (): XrPlane => {
  const matrix = new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.5, -2)
  return { plane: {} as XRPlane, label: 'wall', orientation: 'vertical', polygon: [], min: new Vector2(-1, -1), max: new Vector2(1, 1), center: new Vector3().applyMatrix4(matrix), normal: new Vector3(0, 1, 0).transformDirection(matrix), tracked: true, matrix }
}

async function win(extra: Record<string, unknown> = {}, opts: { view?: XrView; planes?: XrPlane[]; appProvides?: Array<[unknown, unknown]> } = {}) {
  const position = ref<[number, number, number]>([0, 1.4, -1])
  const events: unknown[] = []
  const tracker = { planes: shallowRef(opts.planes ?? []), update() {}, use: vi.fn(() => vi.fn()) }
  const provides: Array<[unknown, unknown]> = [[XR_PLANES, tracker]]
  if (opts.view) provides.push([XR_VIEW, opts.view])
  const t = mount(
    () =>
      h(XrWindow, {
        name: 'w',
        position: position.value,
        'onUpdate:position': (p: [number, number, number]) => (position.value = p),
        onSnap: (l: string | null) => events.push(['snap', l]),
        onPlace: (pl: unknown) => events.push(['place', pl]),
        ...extra,
      }, () => 'content'),
    provides,
    opts.appProvides,
  )
  await t.settle()
  const root = t.roots()[0]!
  const handle = () => t.byName<UikitComponent>('handle')
  const drag = (id: number, ...points: Vector3[]) => {
    const [first, ...rest] = points
    handle().dispatchEvent({ type: 'pointerdown', pointerId: id, point: first, object: { setPointerCapture() {} } } as never)
    for (const p of rest) handle().dispatchEvent({ type: 'pointermove', pointerId: id, point: p } as never)
    handle().dispatchEvent({ type: 'pointerup', pointerId: id, point: points.at(-1) } as never)
  }
  return { t, root, handle, drag, position, events, tracker }
}

describe('XrWindow', () => {
  it('starts at its position and is carried by its handle, keeping the grab offset', async () => {
    const w = await win()
    expect(w.root.position.toArray()).toEqual([0, 1.4, -1])
    w.drag(1, new Vector3(0, 1.2, -1), new Vector3(0.5, 1.3, -1))
    expect(w.root.position.x).toBeCloseTo(0.5)
    expect(w.root.position.y).toBeCloseTo(1.5)
    expect(w.position.value.map((v) => +v.toFixed(5))).toEqual([0.5, 1.5, -1])
    expect(w.events).toEqual([['place', { position: [0.5, 1.5, -1].map((v) => expect.closeTo(v)), yaw: 0 }]])
  })

  it('turns to face the viewer while carried', async () => {
    const w = await win({}, { view: view(new Vector3(0, 1.6, 0)) })
    w.drag(1, new Vector3(0, 1.2, -1), new Vector3(1, 1.2, -1))
    expect(w.root.rotation.y).toBeCloseTo(Math.atan2(-1, 1))
  })

  it('a tap on the handle is not a move; a drag of a window with a fixed position keeps the move', async () => {
    const w = await win()
    w.drag(1, new Vector3(0, 1.2, -1))
    expect(w.events).toEqual([])
    // A parent render with the same position values does not undo the move.
    w.drag(2, new Vector3(0, 1.2, -1), new Vector3(0, 1.2, -0.5))
    const z = w.root.position.z
    // A tap after a move is still not a move.
    const placed = w.events.length
    w.drag(3, new Vector3(0, 1.2, -1))
    expect(w.events).toHaveLength(placed)
    w.position.value = [...w.position.value]
    await nextTick()
    expect(w.root.position.z).toBe(z)
    // A different position from the parent wins.
    w.position.value = [2, 2, 2]
    await nextTick()
    expect(w.root.position.toArray()).toEqual([2, 2, 2])

  })

  it('moves without points are ignored; a fixed window has no handle', async () => {
    const w = await win()
    w.handle().dispatchEvent({ type: 'pointerdown', pointerId: 1, object: { setPointerCapture() {} } } as never)
    w.handle().dispatchEvent({ type: 'pointermove', pointerId: 1 } as never)
    w.handle().dispatchEvent({ type: 'pointerup', pointerId: 1 } as never)
    expect(w.events).toEqual([])
    const fixed = await win({ movable: false })
    expect(fixed.handle).toThrow()
  })

  it('snaps flat onto a wall it is carried near, and reports the plane', async () => {
    const w = await win({ snap: true }, { view: view(), planes: [wall()] })
    expect(w.tracker.use).toHaveBeenCalled()
    w.drag(1, new Vector3(0, 1.4, -1), new Vector3(0, 1.4, -1.9), new Vector3(0, 1.4, -1))
    expect(w.events[0]).toEqual(['snap', 'wall'])
    expect(w.events[1]).toEqual(['snap', null])
    w.drag(2, new Vector3(0, 1.4, -1), new Vector3(0, 1.4, -1.9))
    expect(w.root.position.z).toBeCloseTo(-1.99)
    expect(w.root.rotation.y).toBeCloseTo(0)
  })

  it('stops tracking planes when snapping is turned off', async () => {
    const release = vi.fn()
    const snap = ref<boolean | string[]>(['table'])
    const tracker = { planes: shallowRef([]), update() {}, use: vi.fn(() => release) }
    const t = mount(() => h(XrWindow, { snap: snap.value }), [[XR_PLANES, tracker]])
    await t.settle()
    snap.value = []
    await nextTick()
    expect(release).toHaveBeenCalled()
    t.unmount()
  })

  describe('anchored', () => {
    let store: Map<string, string>
    beforeEach(() => {
      store = new Map()
      vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
    })
    afterEach(() => vi.unstubAllGlobals())

    it('saves where it was put and comes back there', async () => {
      const origin = new Object3D()
      const controller = { session: shallowRef(), store: shallowRef({ getState: () => ({ origin }) } as unknown as XRStore) }
      const w = await win({ anchor: 'shelf' }, { view: view(), appProvides: [[XR_CONTROLLER, controller]] })
      w.drag(1, new Vector3(0, 1.2, -1), new Vector3(1, 1.2, -1))
      expect(JSON.parse(store.get('vue-xr-ui:anchors')!).shelf.pose).toHaveLength(16)
      const again = await win({ anchor: 'shelf' }, { appProvides: [[XR_CONTROLLER, controller]] })
      again.t.frame()
      expect(again.root.position.x).toBeCloseTo(1)
      expect(again.root.rotation.y).toBeCloseTo(Math.atan2(-1, 1))
    })
  })
})
