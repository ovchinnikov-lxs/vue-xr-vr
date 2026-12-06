import { describe, expect, it, vi } from 'vitest'
import { Matrix4, Object3D, Scene, Vector3 } from 'three'
import { effectScope, nextTick, ref } from 'vue'
import { spaceToWorld } from '../src/runtime/xr-pose'
import { createTrackingGuard } from '../src/runtime/tracking'
import { createPalmPose, palmPose } from '../src/runtime/palm'
import { createXrController } from '../src/runtime/controller'
import { frame as enterFrame, useEnterMotion } from '../src/runtime/motion'
import type { FrameCallback, XRStore, XrView } from '../src/runtime/context'

const space = (name = 'space') => ({ name }) as unknown as XRSpace
const at = (x: number, y = 0, z = 0) => new Matrix4().makeTranslation(x, y, z)
const store = (state: Record<string, unknown>) => ({ getState: () => state }) as unknown as XRStore
/** A frame whose getPose returns the matrix registered for the space, or null. */
const xrFrame = (poses: Map<XRSpace, Matrix4>, joints = poses) =>
  ({
    getPose: (s: XRSpace) => (poses.has(s) ? { transform: { matrix: poses.get(s)!.toArray() } } : null),
    getJointPose: (s: XRSpace) => (joints.has(s) ? { transform: { matrix: joints.get(s)!.toArray() } } : null),
  }) as unknown as XRFrame

describe('spaceToWorld', () => {
  it('puts the pose under the scene origin', () => {
    const origin = new Object3D()
    origin.position.set(0, 0, -2)
    const s = space()
    const out = new Matrix4()
    expect(spaceToWorld(store({ origin, originReferenceSpace: {} }), xrFrame(new Map([[s, at(1, 1.5, 0)]])), s, out)).toBe(true)
    expect(new Vector3().setFromMatrixPosition(out).toArray()).toEqual([1, 1.5, -2])
  })

  it('uses the pose alone without an origin object', () => {
    const s = space()
    const out = new Matrix4()
    expect(spaceToWorld(store({ originReferenceSpace: {} }), xrFrame(new Map([[s, at(3)]])), s, out)).toBe(true)
    expect(new Vector3().setFromMatrixPosition(out).x).toBe(3)
  })

  it('is false before the reference space exists, or while the space has no pose', () => {
    const s = space()
    const out = new Matrix4()
    expect(spaceToWorld(store({}), xrFrame(new Map([[s, at(1)]])), s, out)).toBe(false)
    expect(spaceToWorld(store({ originReferenceSpace: {} }), xrFrame(new Map()), s, out)).toBe(false)
  })
})

describe('tracking guard', () => {
  const setup = () => {
    const origin = new Scene()
    const ray = space('ray')
    const grip = space('grip')
    const wrist = space('wrist')
    const handRay = space('hand-ray')
    const controller = { targetRaySpace: ray, gripSpace: grip } as unknown as XRInputSource
    const hand = { targetRaySpace: handRay, hand: new Map([['wrist', wrist]]) } as unknown as XRInputSource
    const make = (s: XRSpace) => {
      const holder = new Object3D() as Object3D & { xrSpace?: XRSpace; transformReady?: boolean }
      holder.xrSpace = s
      holder.transformReady = true
      origin.add(holder)
      return holder
    }
    const controllerRoot = make(ray)
    const handRoot = make(handRay)
    const states = [
      { type: 'controller', inputSource: controller },
      { type: 'hand', inputSource: hand },
      { type: 'transientPointer', inputSource: {} },
    ]
    const guard = createTrackingGuard(store({ origin, originReferenceSpace: {}, inputSourceStates: states }))
    return { guard, controllerRoot, handRoot, ray, grip, wrist, handRay }
  }

  it('leaves tracked inputs alone', () => {
    const t = setup()
    const poses = new Map([[t.ray, at(0)], [t.grip, at(0)], [t.wrist, at(0)], [t.handRay, at(0)]])
    t.guard.update(xrFrame(poses))
    expect(t.controllerRoot.visible).toBe(true)
    expect(t.handRoot.visible).toBe(true)
  })

  it('hides a hand whose joints lost tracking even though its ray still has a guessed pose', () => {
    const t = setup()
    const poses = new Map([[t.ray, at(0)], [t.grip, at(0)], [t.handRay, at(0)]])
    t.guard.update(xrFrame(poses))
    expect(t.handRoot.visible).toBe(false)
    expect(t.handRoot.transformReady).toBe(false)
    expect(t.controllerRoot.visible).toBe(true)
  })

  it('hides a controller without a grip pose, and one without a ray pose', () => {
    const t = setup()
    t.guard.update(xrFrame(new Map([[t.ray, at(0)], [t.handRay, at(0)], [t.wrist, at(0)]])))
    expect(t.controllerRoot.visible).toBe(false)
    t.controllerRoot.visible = true
    // Cached root is reused on the next frame.
    t.guard.update(xrFrame(new Map([[t.grip, at(0)], [t.handRay, at(0)], [t.wrist, at(0)]])))
    expect(t.controllerRoot.visible).toBe(false)
  })

  it('does nothing before the reference space exists, or when the input has no object yet', () => {
    const lonely = { targetRaySpace: space(), gripSpace: space() } as unknown as XRInputSource
    const guard = createTrackingGuard(store({ origin: new Scene(), originReferenceSpace: {}, inputSourceStates: [{ type: 'controller', inputSource: lonely }] }))
    expect(() => guard.update(xrFrame(new Map()))).not.toThrow()
    const t = setup()
    const noSpace = createTrackingGuard(store({ inputSourceStates: [] }))
    expect(() => noSpace.update(xrFrame(new Map()))).not.toThrow()
    expect(t.controllerRoot.visible).toBe(true)
  })
})

describe('palmPose', () => {
  const view = (head: Vector3): XrView => ({ headPosition: (v) => v.copy(head), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} })
  const wrist = space('wrist')
  const knuckle = space('knuckle')
  const hand = new Map([['wrist', wrist], ['middle-finger-metacarpal', knuckle]]) as unknown as XRHand
  const s = store({ originReferenceSpace: {} })

  it('centres between wrist and knuckle and measures the angle to the head', () => {
    // Rotate the wrist so its -y (out of the palm) points up at a head above.
    const flip = new Matrix4().makeRotationX(Math.PI).setPosition(0, 1, 0)
    const poses = new Map([[wrist, flip], [knuckle, at(0, 1, -0.1)]])
    const out = palmPose(s, xrFrame(poses), hand, view(new Vector3(0, 2, -0.05)), createPalmPose())!
    expect(out.center.z).toBeCloseTo(-0.05)
    expect(out.center.y).toBeCloseTo(1)
    expect(out.normal.y).toBeCloseTo(1)
    expect(out.angleToHead).toBeCloseTo(0)
  })

  it('is 180 degrees for a palm facing away from the head', () => {
    const poses = new Map([[wrist, at(0, 1, 0)], [knuckle, at(0, 1, 0)]])
    const out = palmPose(s, xrFrame(poses), hand, view(new Vector3(0, 2, 0)), createPalmPose())!
    expect(out.angleToHead).toBeCloseTo(180)
  })

  it('is undefined when the wrist or the knuckle is not tracked, or the hand lacks the joints', () => {
    expect(palmPose(s, xrFrame(new Map([[knuckle, at(0)]])), hand, view(new Vector3()), createPalmPose())).toBeUndefined()
    expect(palmPose(s, xrFrame(new Map([[wrist, at(0)]])), hand, view(new Vector3()), createPalmPose())).toBeUndefined()
    expect(palmPose(s, xrFrame(new Map()), new Map() as unknown as XRHand, view(new Vector3()), createPalmPose())).toBeUndefined()
  })
})

describe('xr controller', () => {
  const fakeStore = (initial: Record<string, unknown>) => {
    let state = initial
    const subs = new Set<() => void>()
    return {
      enterVR: vi.fn(async () => {}),
      enterAR: vi.fn(async () => {}),
      getState: () => state,
      subscribe: (cb: () => void) => (subs.add(cb), () => subs.delete(cb)),
      set(next: Record<string, unknown>) {
        state = { ...state, ...next }
        subs.forEach((cb) => cb())
      },
    }
  }

  it('needs a scene before entering', async () => {
    const c = createXrController()
    await expect(c.enterVR()).rejects.toThrow(/No <XrScene>/)
    await expect(c.enterAR()).rejects.toThrow(/No <XrScene>/)
  })

  it('follows the store: session, mode, system keyboard, emulator support', async () => {
    const c = createXrController()
    const s = fakeStore({ session: undefined, mode: null })
    const detach = c.attach(s as unknown as XRStore)
    expect(c.isPresenting.value).toBe(false)
    await c.enterVR()
    await c.enterAR()
    expect(s.enterVR).toHaveBeenCalled()
    expect(s.enterAR).toHaveBeenCalled()
    const session = { isSystemKeyboardSupported: true, end: vi.fn(async () => {}) }
    s.set({ session, mode: 'immersive-ar', emulator: {} })
    expect(c.isPresenting.value).toBe(true)
    expect(c.mode.value).toBe('immersive-ar')
    expect(c.systemKeyboard.value).toBe(true)
    expect(c.supported.value).toEqual({ vr: true, ar: true })
    detach()
    expect(c.store.value).toBeUndefined()
    expect(c.session.value).toBeUndefined()
    expect(c.mode.value).toBeNull()
  })

  it('detaching an old store does not clear a newer one', () => {
    const c = createXrController()
    const a = fakeStore({})
    const b = fakeStore({ session: { end: async () => {} }, mode: 'immersive-vr' })
    const detachA = c.attach(a as unknown as XRStore)
    c.attach(b as unknown as XRStore)
    detachA()
    expect(c.store.value).toBe(b)
    expect(c.mode.value).toBe('immersive-vr')
  })

  it('exit ends the session once, even on a double press, and swallows an already-ended session', async () => {
    const c = createXrController()
    const end = vi.fn(async () => {
      throw new Error('already ended')
    })
    const s = fakeStore({ session: { end } })
    c.attach(s as unknown as XRStore)
    await Promise.all([c.exit(), c.exit()])
    expect(end).toHaveBeenCalledTimes(1)
  })

  it('exit without a session does nothing', async () => {
    await expect(createXrController().exit()).resolves.toBeUndefined()
  })

  it('reads support from navigator.xr', async () => {
    vi.stubGlobal('navigator', { xr: { isSessionSupported: (mode: string) => (mode === 'immersive-vr' ? Promise.resolve(true) : Promise.reject(new Error('no'))) } })
    const c = createXrController()
    await new Promise((r) => setTimeout(r))
    expect(c.supported.value).toEqual({ vr: true, ar: false })
    vi.unstubAllGlobals()
  })
})

describe('entrance motion', () => {
  const hub = () => {
    const cbs = new Set<FrameCallback>()
    return { add: (cb: FrameCallback) => (cbs.add(cb), () => cbs.delete(cb)), tick: (d: number) => [...cbs].forEach((cb) => cb(d, undefined)), cbs }
  }

  it('each look starts hidden or small and ends at rest', () => {
    expect(enterFrame('rise', 0)).toEqual({ opacity: 0, transformTranslateY: 40, transformScale: 0.94 })
    expect(enterFrame('rise', 1)).toEqual({ opacity: 1, transformTranslateY: 0, transformScale: 1 })
    expect(enterFrame('unfold', 0).transformScaleY).toBe(0.02)
    expect(enterFrame('unfold', 1)).toEqual({ opacity: 1, transformScaleY: 1, transformScaleX: 1 })
    expect(enterFrame('glitch', 0.9)).toEqual({ opacity: 0.35 + 0.65 * 0.9, transformTranslateX: 0 })
    expect(enterFrame('glitch', 0.5).opacity).toBeLessThan(1)
    expect(enterFrame('nope' as never, 0.5)).toEqual({})
  })

  it('plays over the duration, then clears and stops listening', () => {
    const h = hub()
    const scope = effectScope()
    const state = scope.run(() => useEnterMotion(() => ({ enter: 'rise', duration: 100 }) as never, h, () => false, () => true))!
    expect(state.value.opacity).toBe(0)
    h.tick(50)
    expect(state.value.opacity).toBeGreaterThan(0)
    expect(state.value.opacity).toBeLessThan(1)
    h.tick(60)
    expect(state.value).toEqual({})
    expect(h.cbs.size).toBe(0)
    scope.stop()
  })

  it('replays when shown again, and not at all with reduced motion, no motion or no hub', async () => {
    const h = hub()
    const shown = ref(false)
    const scope = effectScope()
    const state = scope.run(() => useEnterMotion(() => ({ enter: 'unfold' }) as never, h, () => false, () => shown.value))!
    expect(h.cbs.size).toBe(0)
    shown.value = true
    await nextTick()
    expect(h.cbs.size).toBe(1)
    h.tick(10_000)
    expect(state.value).toEqual({})
    scope.stop()

    const reduced = effectScope()
    expect(reduced.run(() => useEnterMotion(() => ({ enter: 'rise' }) as never, h, () => true, () => true))!.value).toEqual({})
    expect(reduced.run(() => useEnterMotion(() => ({ enter: 'none' }) as never, h, () => false, () => true))!.value).toEqual({})
    expect(reduced.run(() => useEnterMotion(() => undefined, h, () => false, () => true))!.value).toEqual({})
    expect(reduced.run(() => useEnterMotion(() => ({ enter: 'rise' }) as never, undefined, () => false, () => true))!.value).toEqual({})
    reduced.stop()
  })
})
