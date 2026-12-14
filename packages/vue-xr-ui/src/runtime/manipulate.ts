import { Box3, Matrix4, Vector3, type Object3D } from 'three'

/**
 * The math behind XrTransformHandles. Everything is in the frame of the
 * object's parent: positions in its units, yaw around its vertical axis.
 * Objects stay upright: only yaw turns them, which is what a model standing
 * on a table or the floor wants.
 */
export interface Pose {
  position: Vector3
  yaw: number
  scale: number
}

/** Horizontal angle of `v` (in the x-z plane), as `rotation.y` measures it. */
export const yawOf = (v: Vector3) => Math.atan2(v.x, v.z)

/** Turns `v` around the vertical axis by `angle` (radians), in place. */
export function turnY(v: Vector3, angle: number): Vector3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const x = v.x * c + v.z * s
  v.z = -v.x * s + v.z * c
  v.x = x
  return v
}

/** The smallest signed difference between two angles, in (-π, π]. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % (2 * Math.PI)
  if (d > Math.PI) d -= 2 * Math.PI
  if (d <= -Math.PI) d += 2 * Math.PI
  return d
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Below this horizontal distance (metres) from the centre, a turn has no direction. */
const MIN_ARM = 0.01

/**
 * How far a pointer has turned around `centre`, from where it went down
 * (`from`) to where it is now (`to`), seen from above. Undefined while
 * either is right above or below the centre.
 */
export function turnAround(centre: Vector3, from: Vector3, to: Vector3): number | undefined {
  const ax = from.x - centre.x
  const az = from.z - centre.z
  const bx = to.x - centre.x
  const bz = to.z - centre.z
  if (Math.hypot(ax, az) < MIN_ARM || Math.hypot(bx, bz) < MIN_ARM) return undefined
  return angleDelta(Math.atan2(ax, az), Math.atan2(bx, bz))
}

/**
 * How much a pointer has pulled away from `centre` (> 1) or pushed toward
 * it (< 1) since it went down at `from`. Undefined when `from` is on the centre.
 */
export function stretch(centre: Vector3, from: Vector3, to: Vector3): number | undefined {
  const d0 = from.distanceTo(centre)
  if (d0 < MIN_ARM) return undefined
  return to.distanceTo(centre) / d0
}

/**
 * The pose that moves `point` (on the object, in its parent's frame) along
 * with a turn of `turn` radians and a scale of `factor` about `pivot`, then
 * a shift to `to`: `point` ends up where `pivot` lands, `to`.
 */
export function aroundPivot(start: Pose, pivot: Vector3, to: Vector3, turn: number, factor: number, out: Pose): Pose {
  out.position.copy(start.position).sub(pivot)
  turnY(out.position, turn).multiplyScalar(factor).add(to)
  out.yaw = start.yaw + turn
  out.scale = start.scale * factor
  return out
}

const scratch = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]

/**
 * Two pointers holding the object (both hands, both controllers): the
 * object follows the midpoint between them, turns as the line between them
 * turns (seen from above) and scales with their distance.
 */
export function twoHanded(
  start: Pose,
  a0: Vector3,
  b0: Vector3,
  a1: Vector3,
  b1: Vector3,
  options: { move: boolean; rotate: boolean; scale: boolean; minScale: number; maxScale: number },
  out: Pose,
): Pose {
  const mid0 = scratch[0]!.addVectors(a0, b0).multiplyScalar(0.5)
  const mid1 = options.move ? scratch[1]!.addVectors(a1, b1).multiplyScalar(0.5) : mid0
  const span0 = scratch[2]!.subVectors(b0, a0)
  const span1 = scratch[3]!.subVectors(b1, a1)
  let turn = 0
  if (options.rotate && Math.hypot(span0.x, span0.z) >= MIN_ARM && Math.hypot(span1.x, span1.z) >= MIN_ARM) {
    turn = angleDelta(yawOf(span0), yawOf(span1))
  }
  let factor = 1
  const d0 = span0.length()
  if (options.scale && d0 >= MIN_ARM) {
    factor = clamp(start.scale * (span1.length() / d0), options.minScale, options.maxScale) / start.scale
  }
  return aroundPivot(start, mid0, mid1, turn, factor, out)
}

const corner = new Vector3()
const toLocal = new Matrix4()
const meshToLocal = new Matrix4()

/**
 * The box around every mesh under `content`, in `content`'s own frame
 * (before its scale): from the geometries' bounding boxes, so it costs a
 * few matrix products, not a walk over the vertices. Empty when there is
 * no mesh.
 */
export function localBounds(content: Object3D, target: Box3): Box3 {
  target.makeEmpty()
  content.updateWorldMatrix(true, true)
  toLocal.copy(content.matrixWorld).invert()
  content.traverse((o) => {
    const geometry = (o as { geometry?: { boundingBox: Box3 | null; computeBoundingBox(): void } }).geometry
    if (!geometry || o.userData.xrHandle) return
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const box = geometry.boundingBox
    if (!box || box.isEmpty()) return
    const m = meshToLocal.multiplyMatrices(toLocal, o.matrixWorld)
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m)
      target.expandByPoint(corner)
    }
  })
  return target
}
