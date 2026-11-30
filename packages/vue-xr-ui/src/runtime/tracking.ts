import type { Object3D } from 'three'
import type { XRStore } from './context'

type SpaceObject = Object3D & { xrSpace?: XRSpace; transformReady?: boolean }

/**
 * Hides a hand or controller that the headset is not tracking right now, and
 * stops its pointers (ray, poke, grab), until tracking comes back.
 *
 * Why: @pmndrs/xr places each input under an object that follows the input's
 * target-ray space and shows it whenever that space has a pose. On Quest a
 * hand that leaves the cameras' view keeps its input source and a guessed
 * target-ray pose, but its joints have no pose: the hand mesh stays frozen in
 * its last joint pose, carried along by the guessed ray, and ends up hanging
 * under the head with a live ray. So an input counts as tracked only while
 * its target ray, its wrist (hand) and its grip (controller) all have a pose.
 * `emulatedPosition` is no signal: IWER sets it on every pose.
 *
 * Call `update(frame)` after `store.update(frame)` on every XR frame. It marks
 * the input's root object invisible and its transform not ready: the pointers
 * read that flag on their next move, before @pmndrs/xr recomputes it, so an
 * untracked input neither shows nor hovers or presses anything.
 */
export function createTrackingGuard(store: XRStore) {
  const roots = new WeakMap<XRInputSource, SpaceObject>()

  /** The object @pmndrs/xr made for this input: the outermost one bound to its target-ray space. */
  const rootOf = (source: XRInputSource): SpaceObject | undefined => {
    const cached = roots.get(source)
    if (cached?.parent) return cached
    let found: SpaceObject | undefined
    store.getState().origin?.traverse((object: SpaceObject) => {
      if (!found && object.xrSpace === source.targetRaySpace) found = object
    })
    if (found) roots.set(source, found)
    return found
  }

  const isTracked = (frame: XRFrame, source: XRInputSource, space: XRReferenceSpace): boolean => {
    if (!frame.getPose(source.targetRaySpace, space)) return false
    if (source.hand) {
      const wrist = source.hand.get('wrist')
      return wrist != null && frame.getJointPose?.(wrist, space) != null
    }
    return !source.gripSpace || frame.getPose(source.gripSpace, space) != null
  }

  return {
    update(frame: XRFrame) {
      const { inputSourceStates, originReferenceSpace } = store.getState()
      if (!originReferenceSpace) return
      for (const state of inputSourceStates) {
        if (state.type !== 'hand' && state.type !== 'controller') continue
        if (isTracked(frame, state.inputSource, originReferenceSpace)) continue
        const root = rootOf(state.inputSource)
        if (!root) continue
        root.visible = false
        root.transformReady = false
      }
    },
  }
}
