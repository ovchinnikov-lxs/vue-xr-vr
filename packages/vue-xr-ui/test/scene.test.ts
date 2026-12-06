// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, inject } from 'vue'
import { Object3D, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createTestApp } from './helpers/mount'
import { XrScene } from '../src/components/XrScene'
import { createXrUi } from '../src/plugin'
import { FRAME_HUB, PRESS_HUB, XR_CONTROLLER, XR_PLANES, XR_VIEW, type FrameHub, type PressHub, type XrView } from '../src/runtime/context'
import { KEY_FOCUS, type KeyFocus } from '../src/runtime/focus'
import { useXr } from '../src/composables/useXr'

// XrScene is glue between TresJS, @pmndrs/xr and three.js's renderer. Those
// need WebGL and a WebXR runtime (the e2e suite runs them for real); here
// they are stand-ins with the same surface, so the glue itself is tested.
const tres = vi.hoisted(() => ({ ctx: undefined as unknown, beforeRender: [] as Array<(s: { delta: number }) => void> }))
vi.mock('@tresjs/core', () => ({
  useTresContext: () => tres.ctx,
  useLoop: () => ({ onBeforeRender: (cb: (s: { delta: number }) => void) => tres.beforeRender.push(cb) }),
}))
const xr = vi.hoisted(() => ({ store: undefined as unknown as FakeStore, options: undefined as unknown }))
type FakeStore = ReturnType<typeof makeStore>
function makeStore() {
  let state: Record<string, unknown> = { inputSourceStates: [], session: undefined, origin: undefined, originReferenceSpace: undefined, mode: null, detectedPlanes: [] }
  const subs = new Set<(s: Record<string, unknown>, p: Record<string, unknown>) => void>()
  return {
    update: vi.fn(),
    destroy: vi.fn(),
    enterVR: vi.fn(),
    enterAR: vi.fn(),
    getState: () => state,
    setState(patch: Record<string, unknown>) {
      const prev = state
      state = { ...state, ...patch }
      subs.forEach((cb) => cb(state, prev))
    },
    subscribe(cb: (s: Record<string, unknown>, p: Record<string, unknown>) => void) {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  }
}
vi.mock('@pmndrs/xr', () => ({
  createXRStore: (_canvas: unknown, _scene: unknown, _camera: unknown, _xr: unknown, options: unknown) => {
    xr.options = options
    return (xr.store = makeStore())
  },
}))

function fakeRenderer() {
  const canvas = document.createElement('canvas')
  const eyes = [new PerspectiveCamera(), new PerspectiveCamera()]
  eyes[0]!.position.set(-0.03, 1.6, 0)
  eyes[1]!.position.set(0.03, 1.6, 0)
  const xrCamera = Object.assign(new PerspectiveCamera(), { cameras: eyes })
  return {
    domElement: canvas,
    localClippingEnabled: false,
    xr: { enabled: false, isPresenting: false, getCamera: () => xrCamera },
    setTransparentSort: vi.fn(),
    loop: undefined as unknown as (time: number, frame?: XRFrame) => void,
    setAnimationLoop: vi.fn(function (this: { loop: unknown }, cb: unknown) {
      this.loop = cb
    }),
    render: vi.fn(),
    getClearAlpha: () => 1,
    setClearAlpha: vi.fn(),
  }
}

interface Seen {
  hub: FrameHub
  presses: PressHub
  view: XrView
  keyFocus: KeyFocus
  planes: unknown
}

function setup(props: Record<string, unknown> = {}) {
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  camera.position.set(0, 1.5, 2)
  const rig = new Object3D()
  rig.add(camera)
  scene.add(rig)
  const renderer = fakeRenderer()
  const loop = { start: vi.fn(), stop: vi.fn() }
  tres.ctx = { renderer: { instance: renderer, loop }, scene: { value: scene }, camera: { activeCamera: { value: camera } } }
  tres.beforeRender = []
  const seen = {} as Seen
  const events: unknown[] = []
  const Probe = defineComponent({
    setup() {
      Object.assign(seen, { hub: inject(FRAME_HUB), presses: inject(PRESS_HUB), view: inject(XR_VIEW), keyFocus: inject(KEY_FOCUS), planes: inject(XR_PLANES) })
      return () => null
    },
  })
  const { app, mount } = createTestApp({
    render: () =>
      h(XrScene, { onSessionStart: () => events.push('start'), onSessionEnd: () => events.push('end'), onRecenter: () => events.push('recenter'), ...props }, () => [h(Probe)]),
  })
  app.use(createXrUi())
  mount()
  return { app, scene, camera, rig, renderer, loop, seen, events, store: xr.store }
}

describe('XrScene', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('needs the plugin', () => {
    const { mount } = createTestApp({ render: () => h(XrScene) })
    expect(mount).toThrow(/Install the plugin/)
  })

  it('sets the renderer up for XR and sharp UI, with the app options last but ours enforced', () => {
    const s = setup({ options: { foveation: 0.5, emulate: true } })
    expect(s.renderer.xr.enabled).toBe(true)
    expect(s.renderer.localClippingEnabled).toBe(true)
    expect(xr.options).toMatchObject({ handTracking: true, frameBufferScaling: 'high', foveation: 0.5, emulate: false, htmlInput: false })
    expect(s.renderer.domElement.tabIndex).toBe(0)
  })

  it('outside a session TresJS drives the frame callbacks; the window loop does nothing', () => {
    const s = setup()
    const cb = vi.fn()
    s.seen.hub.add(cb)
    tres.beforeRender.forEach((f) => f({ delta: 0.016 }))
    expect(cb).toHaveBeenCalledWith(16, undefined)
    expect(s.store.update).toHaveBeenCalledWith(undefined, 16)
    s.renderer.loop(100)
    expect(cb).toHaveBeenCalledTimes(1)
  })

  it('in a session the XR loop drives and renders; passthrough clears to the room; it all goes back after', () => {
    const s = setup()
    const cb = vi.fn()
    s.seen.hub.add(cb)
    s.scene.background = new (class {})() as never
    s.store.setState({ session: {}, mode: 'immersive-ar' })
    expect(s.events).toEqual(['start'])
    expect(s.loop.stop).toHaveBeenCalled()
    expect(s.renderer.setClearAlpha).toHaveBeenCalledWith(0)
    expect(s.scene.background).toBeNull()
    s.renderer.xr.isPresenting = true
    const frame = { getPose: () => null } as unknown as XRFrame
    s.renderer.loop(1000, frame)
    s.renderer.loop(1011, frame)
    expect(cb).toHaveBeenLastCalledWith(11, frame)
    expect(s.renderer.render).toHaveBeenCalledTimes(2)
    // TresJS's own loop is ignored meanwhile.
    tres.beforeRender.forEach((f) => f({ delta: 1 }))
    expect(cb).toHaveBeenCalledTimes(2)
    s.store.setState({ session: undefined })
    expect(s.events).toEqual(['start', 'end'])
    expect(s.loop.start).toHaveBeenCalled()
    expect(s.renderer.setClearAlpha).toHaveBeenLastCalledWith(1)
    expect(s.scene.background).not.toBeNull()
  })

  it('a VR session, or AR without passthrough, keeps the background', () => {
    const s = setup({ passthrough: false })
    s.store.setState({ session: {}, mode: 'immersive-ar' })
    expect(s.renderer.setClearAlpha).not.toHaveBeenCalled()
    s.store.setState({ session: undefined })
  })

  it('re-announces input sources once the origin is known', async () => {
    const s = setup()
    s.store.setState({ inputSourceStates: [{ type: 'hand' }] })
    const before = s.store.getState().inputSourceStates
    s.store.setState({ origin: new Object3D() })
    await Promise.resolve()
    expect(s.store.getState().inputSourceStates).not.toBe(before)
    expect(s.store.getState().inputSourceStates).toEqual(before)
  })

  it('tells listeners and the app when the user recentres', () => {
    const s = setup()
    const space = new EventTarget()
    s.store.setState({ originReferenceSpace: space })
    const cb = vi.fn()
    const off = s.seen.view.onRecenter(cb)
    space.dispatchEvent(new Event('reset'))
    off()
    space.dispatchEvent(new Event('reset'))
    expect(cb).toHaveBeenCalledTimes(1)
    expect(s.events).toEqual(['recenter', 'recenter'])
    s.store.setState({ originReferenceSpace: space })
  })

  it('the head is the scene camera outside a session, the midpoint of the eyes in one', () => {
    const s = setup()
    const head = s.seen.view.headPosition(new Vector3())
    expect(head.toArray()).toEqual([0, 1.5, 2])
    expect(s.seen.view.headDirection(new Vector3()).z).toBeCloseTo(-1)
    s.renderer.xr.isPresenting = true
    s.rig.position.set(1, 0, 0)
    const eyes = s.seen.view.headPosition(new Vector3())
    expect(eyes.x).toBeCloseTo(1)
    expect(eyes.y).toBeCloseTo(1.6)
  })

  it('keys on the canvas drive key focus; modified or handled keys are left alone; a press hides the ring', () => {
    const s = setup()
    const node = new Object3D()
    s.scene.add(node)
    const activate = vi.fn()
    s.seen.keyFocus.register({ node, disabled: () => false, activate })
    const key = (k: string, init: KeyboardEventInit = {}) => {
      const e = new KeyboardEvent('keydown', { key: k, cancelable: true, ...init })
      s.renderer.domElement.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(key('Tab', { ctrlKey: true })).toBe(false)
    expect(key('Tab')).toBe(true)
    expect(key('Enter')).toBe(true)
    expect(activate).toHaveBeenCalled()
    expect(key('x')).toBe(false)
    expect(key('Tab', { shiftKey: true })).toBe(false)
    s.seen.keyFocus.move(1)
    expect(s.seen.keyFocus.visible.value).toBe(true)
    // A hand hovering over nothing is not a press.
    const voidObject = Object.assign(new Object3D(), { isVoidObject: true })
    const root = new Object3D()
    s.seen.presses.addRoot(root)
    root.dispatchEvent({ type: 'pointerdown', object: voidObject, details: { type: 'sphere' } } as never)
    expect(s.seen.keyFocus.visible.value).toBe(true)
    root.dispatchEvent({ type: 'pointerdown', object: node } as never)
    expect(s.seen.keyFocus.visible.value).toBe(false)
    s.seen.keyFocus.move(1)
    s.renderer.domElement.dispatchEvent(new FocusEvent('focusout'))
    expect(s.seen.keyFocus.visible.value).toBe(false)
  })

  it('installs an emulator object; old-style values only warn', async () => {
    const install = vi.fn(async () => {})
    setup({ emulator: { install } })
    expect(install).toHaveBeenCalledWith(xr.store)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    setup({ emulator: true })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('createXrEmulator'))
    setup({ emulator: { install: async () => Promise.reject(new Error('no')) } })
    await new Promise((r) => setTimeout(r))
    expect(warn).toHaveBeenCalledWith('[vue-xr-ui] Could not start the WebXR emulator.', expect.any(Error))
  })

  it('the app controller follows the store, and unmounting tears it all down', () => {
    let controller!: ReturnType<typeof useXr>
    const s = setup()
    s.app.runWithContext(() => (controller = inject(XR_CONTROLLER)!))
    expect(controller.store.value).toBe(s.store)
    s.store.setState({ session: {}, mode: 'immersive-ar' })
    s.app.unmount()
    expect(s.store.destroy).toHaveBeenCalled()
    expect(s.renderer.setAnimationLoop).toHaveBeenLastCalledWith(null)
    expect(controller.store.value).toBeUndefined()
  })
})
