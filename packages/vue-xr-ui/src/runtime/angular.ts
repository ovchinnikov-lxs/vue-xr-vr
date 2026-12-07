import { inject, onBeforeUnmount, shallowRef, type ShallowRef } from 'vue'
import { Vector3, type Object3D } from 'three'
import { FRAME_HUB, XR_VIEW } from './context'

const head = new Vector3()
const position = new Vector3()
const scale = new Vector3()

/** Relative change below which a fitted size is kept, so a swaying head does not relayout every frame. */
export const ANGULAR_DEAD_BAND = 0.03

/**
 * Layout units (dmm of the node's root) that `node` must measure to subtend
 * `degrees` from `eye`. A dmm is a milliradian only at the root's reading
 * distance; this uses the real distance, the root's `pixelSize` and any
 * world scale on the way. Never below `minDegrees`.
 */
export function angularUnits(node: Object3D, eye: Vector3, degrees: number, minDegrees: number): number {
  node.updateWorldMatrix(true, false)
  node.getWorldPosition(position)
  node.getWorldScale(scale)
  const ui = node as { properties?: { value: { pixelSize?: unknown } }; size?: { value?: [number, number] } }
  // uikit scales a laid-out component's own object by its size in metres:
  // its world scale over its size is the metres per unit, pixelSize and
  // every scale above it included. Before layout: pixelSize times the scale.
  const laidOut = ui.size?.value?.[1]
  const metresPerUnit = laidOut
    ? Math.abs(scale.y) / laidOut
    : Number(ui.properties?.value.pixelSize ?? 0.01) * Math.max(Math.abs(scale.y), 1e-6)
  const distance = Math.max(0.05, eye.distanceTo(position))
  const angle = (Math.max(degrees, minDegrees) * Math.PI) / 180
  return (2 * distance * Math.tan(angle / 2)) / metresPerUnit
}

/**
 * Keeps a size in layout units that makes `node()` look `degrees()` tall
 * from the viewer's head, refreshed every frame. `undefined` while
 * `degrees()` is unset or there is no scene (the caller uses its fixed size).
 * Only a change above ANGULAR_DEAD_BAND is applied: each one reflows the layout.
 */
export function useAngularSize(
  node: () => Object3D | undefined,
  degrees: () => number | undefined,
  minDegrees: () => number,
): Readonly<ShallowRef<number | undefined>> {
  const fitted = shallowRef<number>()
  const view = inject(XR_VIEW, undefined)
  const hub = inject(FRAME_HUB, undefined)
  if (!view || !hub) return fitted
  let lastWanted: number | undefined
  onBeforeUnmount(
    hub.add(() => {
      const target = node()
      const wanted = degrees()
      if (wanted == null || !target || !target.parent) {
        if (fitted.value !== undefined) fitted.value = undefined
        return
      }
      const units = angularUnits(target, view.headPosition(head), wanted, minDegrees())
      const now = fitted.value
      // A new angle applies at once; the dead band is for head movement.
      if (now == null || wanted !== lastWanted || Math.abs(units - now) / now > ANGULAR_DEAD_BAND) fitted.value = Math.round(units * 10) / 10
      lastWanted = wanted
    }),
  )
  return fitted
}

/** Degrees that `units` dmm subtend at the reading distance (1 dmm = 1 mrad). */
export const dmmToDegrees = (units: number) => (units * 0.001 * 180) / Math.PI
