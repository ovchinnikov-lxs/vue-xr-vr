import { describe, expect, it } from 'vitest'
import { Matrix4, Vector2, Vector3 } from 'three'
import { createPlaneTracker, snapToPlanes, type XrPlane } from '../src/runtime/planes'
import type { XRStore } from '../src/runtime/context'

const square = (half: number) => [
  { x: -half, y: 0, z: -half },
  { x: half, y: 0, z: -half },
  { x: half, y: 0, z: half },
  { x: -half, y: 0, z: half },
] as DOMPointReadOnly[]

const xrPlane = (label: string | undefined, orientation: 'horizontal' | 'vertical', changed = 1) =>
  ({ semanticLabel: label, orientation, polygon: square(0.5), lastChangedTime: changed, planeSpace: { label } }) as unknown as XRPlane

function harness() {
  const poses = new Map<unknown, Matrix4>()
  const state = { originReferenceSpace: {}, detectedPlanes: [] as XRPlane[], session: undefined as unknown }
  const store = { getState: () => state } as unknown as XRStore
  const frame = { getPose: (s: unknown) => (poses.has(s) ? { transform: { matrix: poses.get(s)!.toArray() } } : null) } as unknown as XRFrame
  return { tracker: createPlaneTracker(store), state, poses, frame }
}

describe('plane tracker', () => {
  it('does no work until something uses planes, and clears when the last user leaves', () => {
    const h = harness()
    const floor = xrPlane('Floor', 'horizontal')
    h.state.detectedPlanes = [floor]
    h.poses.set(floor.planeSpace, new Matrix4())
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value).toHaveLength(0)
    const a = h.tracker.use()
    const b = h.tracker.use()
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value).toHaveLength(1)
    a()
    expect(h.tracker.planes.value).toHaveLength(1)
    b()
    expect(h.tracker.planes.value).toHaveLength(0)
  })

  it('describes each plane: lower-case label, orientation, bounds, world centre and normal', () => {
    const h = harness()
    h.tracker.use()
    const wall = xrPlane('WALL', 'vertical')
    const odd = xrPlane(undefined, 'horizontal')
    h.state.detectedPlanes = [wall, odd]
    // The wall plane stands up: local +y (its normal) points along world +z.
    h.poses.set(wall.planeSpace, new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.5, -2))
    h.tracker.update(h.frame)
    const [w, o] = h.tracker.planes.value
    expect(w!.label).toBe('wall')
    expect(w!.orientation).toBe('vertical')
    expect(w!.min.toArray()).toEqual([-0.5, -0.5])
    expect(w!.max.toArray()).toEqual([0.5, 0.5])
    expect(w!.tracked).toBe(true)
    expect(w!.center.toArray().map((v) => +v.toFixed(5))).toEqual([0, 1.5, -2])
    expect(w!.normal.z).toBeCloseTo(1)
    expect(o!.label).toBe('')
    expect(o!.tracked).toBe(false)
  })

  it('keeps the list (same array) while nothing appears or goes, drops planes that went', () => {
    const h = harness()
    h.tracker.use()
    const a = xrPlane('table', 'horizontal')
    const b = xrPlane('wall', 'vertical')
    h.state.detectedPlanes = [a, b]
    h.tracker.update(h.frame)
    const first = h.tracker.planes.value
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value).toBe(first)
    h.state.detectedPlanes = [b]
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value.map((p) => p.label)).toEqual(['wall'])
  })

  it('re-reads the outline only when the plane changed', () => {
    const h = harness()
    h.tracker.use()
    const p = xrPlane('table', 'horizontal', 1) as unknown as { polygon: DOMPointReadOnly[]; lastChangedTime: number }
    h.state.detectedPlanes = [p as unknown as XRPlane]
    h.tracker.update(h.frame)
    p.polygon = square(2)
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value[0]!.max.x).toBe(0.5)
    p.lastChangedTime = 2
    h.tracker.update(h.frame)
    expect(h.tracker.planes.value[0]!.max.x).toBe(2)
  })

  it('keeps the last poses on a frame without an XRFrame during a session; empties outside one', () => {
    const h = harness()
    h.tracker.use()
    h.state.detectedPlanes = [xrPlane('wall', 'vertical')]
    h.tracker.update(h.frame)
    h.state.session = {}
    h.tracker.update(undefined)
    expect(h.tracker.planes.value).toHaveLength(1)
    h.state.session = undefined
    h.tracker.update(undefined)
    expect(h.tracker.planes.value).toHaveLength(0)
  })
})

const plane = (p: Partial<XrPlane> & { matrix: Matrix4 }): XrPlane => {
  const center = new Vector3().applyMatrix4(p.matrix)
  const normal = new Vector3(0, 1, 0).transformDirection(p.matrix)
  return { plane: {} as XRPlane, label: 'wall', orientation: 'vertical', polygon: [], min: new Vector2(-1, -1), max: new Vector2(1, 1), center, normal, tracked: true, ...p }
}

describe('snapToPlanes', () => {
  // A wall at z = -2 facing +z (into the room, where the viewer is).
  const wall = plane({ matrix: new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.5, -2) })
  // A table top at y = 0.75 facing up.
  const table = plane({ label: 'table', orientation: 'horizontal', matrix: new Matrix4().setPosition(0, 0.75, -1) })
  const head = new Vector3(0, 1.6, 0)

  it('sticks flat to a near wall, a centimetre in front, facing the viewer', () => {
    const hit = snapToPlanes(new Vector3(0.2, 1.4, -1.9), [wall], true, 0.2, 0.1, head)!
    expect(hit.plane).toBe(wall)
    expect(hit.position.z).toBeCloseTo(-1.99)
    expect(hit.position.x).toBeCloseTo(0.2)
    expect(hit.yaw).toBeCloseTo(0)
  })

  it('faces into the room from behind a wall too', () => {
    const hit = snapToPlanes(new Vector3(0, 1.5, -2.1), [wall], true, 0.2, 0.1, new Vector3(0, 1.6, -4))!
    expect(hit.position.z).toBeCloseTo(-2.01)
    expect(Math.abs(hit.yaw)).toBeCloseTo(Math.PI)
  })

  it('stands on a table with its bottom edge on the surface, turned to the viewer', () => {
    const hit = snapToPlanes(new Vector3(0.3, 0.9, -1), [table], true, 0.2, 0.1, new Vector3(0.3, 1.6, 0))!
    expect(hit.position.toArray()).toEqual([0.3, 0.85, -1])
    expect(hit.yaw).toBeCloseTo(0)
  })

  it('takes the nearest of several matching planes', () => {
    const near = plane({ matrix: new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 1.5, -1.95) })
    expect(snapToPlanes(new Vector3(0, 1.5, -1.9), [wall, near], true, 0.2, 0.1, head)!.plane).toBe(near)
  })

  it('ignores planes that are too far, outside the outline, untracked, filtered out or not facing up', () => {
    const p = new Vector3(0, 1.5, -1.9)
    expect(snapToPlanes(new Vector3(0, 1.5, -1), [wall], true, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(new Vector3(3, 1.5, -1.9), [wall], true, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(p, [{ ...wall, tracked: false }], true, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(p, [wall], false, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(p, [wall], ['table'], 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(p, [wall], ['wall'], 0.2, 0.1, head)).toBeDefined()
    expect(snapToPlanes(p, [{ ...wall, label: 'door frame' }], true, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(p, [{ ...wall, label: '' }], true, 0.2, 0.1, head)).toBeDefined()
    const ceiling = plane({ label: 'table', orientation: 'horizontal', matrix: new Matrix4().makeRotationX(Math.PI).setPosition(0, 0.75, -1) })
    expect(snapToPlanes(new Vector3(0, 0.8, -1), [ceiling], true, 0.2, 0.1, head)).toBeUndefined()
    expect(snapToPlanes(new Vector3(0, 1.5, -1), [table], true, 0.2, 0.1, head)).toBeUndefined()
  })

  it('skips a "wall" lying flat: it has no upright direction to face', () => {
    const flat = plane({ orientation: 'vertical', matrix: new Matrix4().setPosition(0, 1, -1) })
    expect(snapToPlanes(new Vector3(0, 1.05, -1), [flat], true, 0.2, 0.1, head)).toBeUndefined()
  })
})
