import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Box3, BoxGeometry, Group, Mesh, MeshBasicMaterial, Object3D, Vector3 } from 'three'
import { mount } from './helpers/mount'
import { XrTransformHandles, type XrTransform } from '../src/components/XrTransformHandles'
import { angleDelta, aroundPivot, localBounds, stretch, turnAround, turnY, twoHanded, yawOf, type Pose } from '../src/runtime/manipulate'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const pose = (p = v(0, 0, 0), yaw = 0, scale = 1): Pose => ({ position: p, yaw, scale })
const out = () => pose()

describe('manipulate math', () => {
  it('turns around the vertical axis as rotation.y does', () => {
    const o = new Object3D()
    o.rotation.y = 0.7
    o.updateMatrixWorld()
    const expected = v(0.3, 0.2, 0.5).applyMatrix4(o.matrixWorld)
    expect(turnY(v(0.3, 0.2, 0.5), 0.7).distanceTo(expected)).toBeLessThan(1e-9)
    expect(yawOf(turnY(v(0, 0, 1), 0.4))).toBeCloseTo(0.4)
  })

  it('takes the short way between angles', () => {
    expect(angleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6)
    expect(angleDelta(-3, 3)).toBeCloseTo(6 - 2 * Math.PI)
    expect(angleDelta(0.1, 0.3)).toBeCloseTo(0.2)
    expect(angleDelta(0, Math.PI)).toBeCloseTo(Math.PI)
  })

  it('measures a turn around a centre, not right above it', () => {
    const c = v(0, 1, 0)
    expect(turnAround(c, v(0, 1, 1), v(1, 1.5, 0))).toBeCloseTo(Math.PI / 2)
    expect(turnAround(c, v(0, 2, 0), v(1, 1, 0))).toBeUndefined()
    expect(turnAround(c, v(1, 1, 0), v(0, 0, 0.001))).toBeUndefined()
  })

  it('measures a stretch away from the centre', () => {
    expect(stretch(v(0, 0, 0), v(0.1, 0, 0), v(0.3, 0, 0))).toBeCloseTo(3)
    expect(stretch(v(0, 0, 0), v(0, 0, 0), v(1, 0, 0))).toBeUndefined()
  })

  it('turns and scales about a pivot: the pivot point stays', () => {
    // A point of the object at the pivot stays put when turned and scaled about it.
    const start = pose(v(1, 0, 0), 0, 1)
    const pivot = v(1, 0, 1)
    const r = aroundPivot(start, pivot, pivot, Math.PI / 2, 2, out())
    expect(r.yaw).toBeCloseTo(Math.PI / 2)
    expect(r.scale).toBe(2)
    // The origin was 1 m behind the pivot (-z); turned a quarter, doubled: 2 m to its -x.
    expect(r.position.distanceTo(v(-1, 0, 1))).toBeLessThan(1e-9)
  })

  it('two hands: follows the midpoint, turns with the line between them, scales with their distance', () => {
    const options = { move: true, rotate: true, scale: true, minScale: 0.5, maxScale: 3 }
    const start = pose(v(0, 1, -1), 0, 1)
    const r = twoHanded(start, v(-0.1, 1, -1), v(0.1, 1, -1), v(0.1, 1.2, -1.2), v(0.1, 1.2, -0.8), options, out())
    expect(r.position.distanceTo(v(0.1, 1.2, -1))).toBeLessThan(1e-9)
    expect(Math.abs(r.yaw)).toBeCloseTo(Math.PI / 2)
    expect(r.scale).toBeCloseTo(2)
    // Clamped.
    expect(twoHanded(start, v(-0.1, 1, -1), v(0.1, 1, -1), v(-1, 1, -1), v(1, 1, -1), options, out()).scale).toBe(3)
    // Switched off: only what is allowed changes.
    const still = twoHanded(start, v(-0.1, 1, -1), v(0.1, 1, -1), v(0.5, 1, -1.2), v(0.5, 1, -0.8), { ...options, move: false, rotate: false, scale: false }, out())
    expect(still.position.distanceTo(start.position)).toBeLessThan(1e-9)
    expect(still.yaw).toBe(0)
    expect(still.scale).toBe(1)
    // Hands on top of each other: no direction, no ratio.
    const stacked = twoHanded(start, v(0, 1, -1), v(0, 1.005, -1), v(0, 1, -1), v(0, 1.5, -1), options, out())
    expect(stacked.yaw).toBe(0)
    expect(stacked.scale).toBe(1)
  })

  it('bounds the meshes in the content frame, skipping handles', () => {
    const content = new Group()
    content.position.set(5, 0, 0)
    content.scale.setScalar(3)
    const a = new Mesh(new BoxGeometry(0.2, 0.2, 0.2))
    a.position.set(0.1, 0, 0)
    const handle = new Mesh(new BoxGeometry(10, 10, 10))
    handle.userData.xrHandle = true
    content.add(a, handle, new Object3D())
    const box = localBounds(content, new Box3())
    expect(box.min.toArray().map((n) => +n.toFixed(6) + 0)).toEqual([0, -0.1, -0.1])
    expect(box.max.toArray().map((n) => +n.toFixed(6) + 0)).toEqual([0.2, 0.1, 0.1])
    expect(localBounds(new Group(), new Box3()).isEmpty()).toBe(true)
  })
})

type Api = { transform(): XrTransform }

function setup(extra: Record<string, unknown> = {}) {
  const position = ref<[number, number, number]>([0, 1, -1])
  const yaw = ref(0)
  const scale = ref(1)
  const events: unknown[] = []
  const api = ref<Api>()
  const t = mount(() =>
    h(
      XrTransformHandles,
      {
        ref: api,
        name: 'thing',
        position: position.value,
        yaw: yaw.value,
        scale: scale.value,
        'onUpdate:position': (p: [number, number, number]) => (position.value = p),
        'onUpdate:yaw': (y: number) => (yaw.value = y),
        'onUpdate:scale': (s: number) => (scale.value = s),
        onStart: (a: string) => events.push(['start', a]),
        onEnd: (tr: XrTransform) => events.push(['end', tr]),
        ...extra,
      },
      () => null,
    ),
  )
  const [root, content] = t.groups() as [Group, Group]
  // TresJS would nest the groups and put the slot's mesh in; the harness builds no three.js tree.
  root.add(content)
  const mesh = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshBasicMaterial())
  content.add(mesh)
  const scene = new Object3D()
  scene.add(root)
  const handles = root.getObjectByName('transform-handles')!
  const handle = (name: string) => root.getObjectByName(name)! as Mesh
  let id = 1
  const fire = (target: Object3D, type: string, pointerId: number, point?: Vector3, extraEvent: Record<string, unknown> = {}) => {
    let stopped = false
    target.dispatchEvent({ type, pointerId, point, object: { setPointerCapture() {} }, stopPropagation: () => (stopped = true), ...extraEvent } as never)
    // Bubble as @pmndrs/pointer-events does, unless stopped.
    for (let o = target.parent; o && !stopped; o = o.parent) o.dispatchEvent({ type, pointerId, point, object: { setPointerCapture() {} }, stopPropagation: () => (stopped = true) } as never)
  }
  /** A pointer goes down on `target` at `from`, moves through `points`, and lets go. */
  const drag = (target: Object3D, from: Vector3, ...points: Vector3[]) => {
    const p = id++
    fire(target, 'pointerdown', p, from)
    for (const at of points) fire(target, 'pointermove', p, at)
    fire(target, 'pointerup', p, points.at(-1) ?? from)
  }
  return { t, root, content, mesh, handles, handle, fire, drag, position, yaw, scale, events, api, nextId: () => id++ }
}

describe('XrTransformHandles', () => {
  it('places the object from its props and carries it when grabbed', async () => {
    const s = setup()
    s.t.frame()
    expect(s.root.position.toArray()).toEqual([0, 1, -1])
    s.drag(s.mesh, v(0, 1, -0.9), v(0.1, 1.05, -0.9), v(0.2, 1.1, -0.9))
    expect(s.root.position.x).toBeCloseTo(0.2)
    expect(s.root.position.y).toBeCloseTo(1.1)
    expect(s.events[0]).toEqual(['start', 'move'])
    expect((s.events[1] as [string, XrTransform])[1].position[0]).toBeCloseTo(0.2)
    await nextTick()
    expect(s.position.value[0]).toBeCloseTo(0.2)
    // A new value from the parent wins.
    s.position.value = [1, 1, -2]
    await nextTick()
    expect(s.root.position.toArray()).toEqual([1, 1, -2])
    s.yaw.value = 0.5
    s.scale.value = 10
    await nextTick()
    expect(s.root.rotation.y).toBe(0.5)
    // Clamped to maxScale.
    expect(s.content.scale.x).toBe(4)
    expect(s.api.value!.transform()).toEqual({ position: [1, 1, -2], yaw: 0.5, scale: 4 })
  })

  it('works in the parent frame', () => {
    const s = setup()
    const parent = new Group()
    parent.position.set(10, 0, 0)
    s.root.parent!.add(parent)
    parent.add(s.root)
    s.drag(s.mesh, v(10, 1, -0.9), v(10.3, 1, -0.9))
    expect(s.root.position.x).toBeCloseTo(0.3)
  })

  it('does not move when not movable, but two hands still scale and turn it', () => {
    const s = setup({ movable: false })
    s.drag(s.mesh, v(0, 1, -0.9), v(0.3, 1, -0.9))
    expect(s.root.position.x).toBe(0)
    const a = s.nextId()
    const b = s.nextId()
    s.fire(s.mesh, 'pointerdown', a, v(-0.1, 1, -0.9))
    s.fire(s.mesh, 'pointerdown', b, v(0.1, 1, -0.9))
    s.fire(s.mesh, 'pointermove', b, v(0.3, 1, -0.9))
    expect(s.content.scale.x).toBeCloseTo(2)
    expect(s.root.position.x).toBeCloseTo(0)
    s.fire(s.mesh, 'pointerup', a)
    s.fire(s.mesh, 'pointerup', b)
    // A single grab does nothing at all: no start, no end.
    expect(s.events.map((e) => (e as string[])[0])).toEqual(['start', 'end'])
    expect(s.events[0]).toEqual(['start', 'both-hands'])
    // One hand letting go ends it; the other alone does nothing.
    const c = s.nextId()
    const d = s.nextId()
    s.fire(s.mesh, 'pointerdown', c, v(-0.1, 1, -0.9))
    s.fire(s.mesh, 'pointerdown', d, v(0.1, 1, -0.9))
    s.fire(s.mesh, 'pointerup', c)
    s.fire(s.mesh, 'pointermove', d, v(0.5, 1, -0.9))
    s.fire(s.mesh, 'pointerup', d)
    expect(s.events.length).toBe(4)
  })

  it('two pointers move, turn and scale it; one letting go carries on with the other', () => {
    const s = setup()
    const a = s.nextId()
    const b = s.nextId()
    s.fire(s.mesh, 'pointerdown', a, v(-0.1, 1, -1))
    s.fire(s.mesh, 'pointerdown', b, v(0.1, 1, -1))
    expect(s.events.at(-1)).toEqual(['start', 'both-hands'])
    // Swing the right hand back a quarter turn about the left one and twice as far.
    s.fire(s.mesh, 'pointermove', b, v(-0.1, 1, -1.4))
    expect(s.content.scale.x).toBeCloseTo(2)
    expect(Math.abs(s.root.rotation.y)).toBeCloseTo(Math.PI / 2)
    // A third pointer is ignored.
    s.fire(s.mesh, 'pointerdown', s.nextId(), v(0, 1, -1))
    s.fire(s.mesh, 'pointerup', b, v(-0.1, 1, -1.4))
    const before = s.root.position.clone()
    s.fire(s.mesh, 'pointermove', a, v(0, 1, -1))
    expect(s.root.position.x - before.x).toBeCloseTo(0.1)
    expect(s.content.scale.x).toBeCloseTo(2)
    s.fire(s.mesh, 'pointerup', a, v(0, 1, -1))
    // A pointer that was never down does nothing; a lost press ends the manipulation.
    s.fire(s.mesh, 'pointerup', 99)
    const c = s.nextId()
    s.fire(s.mesh, 'pointerdown', c, v(0, 1, -1))
    s.fire(s.mesh, 'pointercancel', c)
    expect(s.events.filter((e) => (e as string[])[0] === 'end').length).toBeGreaterThanOrEqual(2)
  })

  it('starts clamped to its scale limits', () => {
    const s = setup({ scale: 10, maxScale: 3 })
    s.t.frame()
    expect(s.content.scale.x).toBe(3)
  })

  it('shows its handles on hover and while held, and hides them after a moment', () => {
    const s = setup()
    s.t.frame()
    expect(s.handles.visible).toBe(false)
    expect((s.handles as { pointerEvents?: string }).pointerEvents).toBe('none')
    s.fire(s.mesh, 'pointerenter', 7)
    s.t.frame()
    expect(s.handles.visible).toBe(true)
    // Sized around the 0.2 m box plus padding.
    expect(s.handle('scale-top-front-right').position.toArray().map((n) => +n.toFixed(3) + 0)).toEqual([0.11, 0.11, 0.11])
    expect(s.handle('rotate-back-left').position.toArray().map((n) => +n.toFixed(3) + 0)).toEqual([-0.11, 0, -0.11])
    s.fire(s.mesh, 'pointerleave', 7)
    s.t.frame(100)
    expect(s.handles.visible).toBe(true)
    s.t.frame(400)
    expect(s.handles.visible).toBe(false)
    // Hidden handles catch no pointer: each one's own setting wins over the group's.
    expect((s.handle('scale-top-front-right') as { pointerEvents?: string }).pointerEvents).toBe('none')
    s.drag(s.handle('scale-top-front-right'), v(0.1, 1.1, -0.9), v(0.3, 1.3, -0.7))
    s.fire(s.mesh, 'pointerenter', undefined as never)
    s.fire(s.mesh, 'pointerleave', undefined as never)
  })

  it('always / never, and per-kind switches', () => {
    const always = setup({ handles: 'always', scalable: false })
    always.t.frame()
    expect(always.handles.visible).toBe(true)
    expect(always.handle('scale-top-front-right').visible).toBe(false)
    expect(always.handle('rotate-front-right').visible).toBe(true)
    const never = setup({ handles: 'never' })
    never.fire(never.mesh, 'pointerenter', 1)
    never.t.frame()
    expect(never.handles.visible).toBe(false)
    const none = setup({ handles: 'always', scalable: false, rotatable: false })
    none.t.frame()
    expect(none.handles.visible).toBe(false)
  })

  it('a corner scales it about its centre, within limits', () => {
    const s = setup({ handles: 'always', minScale: 0.5, maxScale: 2 })
    s.t.frame()
    const corner = s.handle('scale-top-front-right')
    // The box centre is at the object's origin, (0, 1, -1).
    s.drag(corner.children[0]!, v(0.1, 1.1, -0.9), v(0.15, 1.15, -0.85))
    expect(s.content.scale.x).toBeCloseTo(1.5)
    expect(s.root.position.toArray().map((n) => +n.toFixed(6) + 0)).toEqual([0, 1, -1])
    expect(s.events.slice(0, 1)).toEqual([['start', 'scale']])
    s.drag(corner, v(0.1, 1.1, -0.9), v(1, 2, 0))
    expect(s.content.scale.x).toBe(2)
    // The hovered or dragged handle lights up.
    const unlit = corner.scale.x
    s.fire(corner, 'pointerenter', 3)
    s.t.frame()
    expect(corner.scale.x).toBeGreaterThan(unlit)
    // The hit target stays the theme's smallest target, however the handle is drawn.
    corner.updateMatrixWorld(true)
    expect(corner.children[0]!.getWorldScale(new Vector3()).x).toBeCloseTo(0.024)
    s.fire(corner, 'pointerleave', 3)
    s.fire(corner, 'pointerenter', undefined as never)
    s.fire(corner, 'pointerleave', undefined as never)
    // From the centre itself: no direction to scale along.
    s.drag(corner, v(0, 1, -1), v(1, 1, -1))
    expect(s.content.scale.x).toBe(2)
  })

  it('a knob turns it about its centre; a grab of the object meanwhile does not move it', () => {
    const s = setup({ handles: 'always' })
    const offCentre = new Mesh(new BoxGeometry(0.2, 0.2, 0.2))
    offCentre.position.set(0.2, 0, 0)
    s.content.add(offCentre)
    s.t.frame()
    const knob = s.handle('rotate-front-right')
    const p = s.nextId()
    // The box spans x -0.1..0.3: centre at x 0.1.
    s.fire(knob, 'pointerdown', p, v(0.1, 1, -0.8))
    s.fire(s.mesh, 'pointerdown', s.nextId(), v(0, 1, -0.9))
    s.fire(knob, 'pointermove', p, v(0.3, 1, -1))
    expect(s.root.rotation.y).toBeCloseTo(Math.PI / 2)
    // Turned about the centre: the origin swung from 0.1 m left of it to 0.1 m in front.
    expect(s.root.position.toArray().map((n) => +n.toFixed(6) + 0)).toEqual([0.1, 1, -0.9])
    // Right above the centre: no turn.
    s.fire(knob, 'pointermove', p, v(0.1, 1.5, -1))
    expect(s.root.rotation.y).toBeCloseTo(Math.PI / 2)
    s.fire(knob, 'pointercancel', p)
    expect((s.events.at(-1) as string[])[0]).toBe('end')
    // A move from a pointer that is not dragging it, and a disabled knob, do nothing.
    s.fire(knob, 'pointermove', 42, v(0, 0, 0))
    const off = setup({ handles: 'always', rotatable: false })
    off.t.frame()
    off.drag(off.handle('rotate-front-right'), v(0.1, 1, -0.9), v(0.3, 1, -1))
    expect(off.root.rotation.y).toBe(0)
  })

  it('ignores presses without a point and cleans up on unmount', () => {
    const s = setup()
    s.fire(s.mesh, 'pointerdown', 5, undefined)
    s.fire(s.mesh, 'pointermove', 5, undefined)
    s.fire(s.handle('scale-top-front-right'), 'pointerdown', 6, undefined)
    expect(s.root.position.toArray()).toEqual([0, 1, -1])
    s.t.unmount()
    expect(s.root.getObjectByName('transform-handles')).toBeUndefined()
  })
})
