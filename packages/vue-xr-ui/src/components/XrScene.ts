import { defineComponent, onBeforeUnmount, onMounted, provide, type PropType } from 'vue'
import { useLoop, useTresContext } from '@tresjs/core'
import { reversePainterSortStable } from '@pmndrs/uikit'
import { createXRStore, type XRStoreOptions } from '@pmndrs/xr'
import { getVoidObject } from '@pmndrs/pointer-events'
import type { Object3D, Scene, Vector3, WebGLRenderer } from 'three'
import { FRAME_HUB, PRESS_HUB, XR_CONTROLLER, XR_PLANES, XR_VIEW, type FrameCallback, type FrameHub, type PressHub, type ScenePointerEvent, type XrView } from '../runtime/context'
import type { InternalXrController } from '../runtime/controller'
import { injectAppWide } from '../runtime/app-inject'
import type { XrEmulator } from '../runtime/emulator'
import { createFocusScope, FOCUS_SCOPE } from '../runtime/modal'
import { createKeyFocus, KEY_FOCUS } from '../runtime/focus'
import { createScreenReaderMirror, type ScreenReaderMirror } from '../runtime/a11y'
import { createPlaneTracker } from '../runtime/planes'
import { EFFECT_EPOCH, effectTime } from '../runtime/effects'
import { useXrReducedMotion } from '../composables/useXrReducedMotion'
import { createTrackingGuard } from '../runtime/tracking'
import { createNotifier, XR_NOTIFIER } from '../runtime/notify'
import { createWorkspace, XR_WORKSPACE } from '../runtime/workspace'

/**
 * Turns a <TresCanvas> into an XR-capable scene. Place it directly inside
 * <TresCanvas>; every vue-xr-ui component must live below it.
 *
 * It owns three things:
 * - the @pmndrs/xr store (session, controllers, hands, pointer events in XR),
 * - one frame loop that keeps running inside the headset,
 * - the renderer flags uikit needs (local clipping, transparent sort).
 */
export const XrScene = defineComponent({
  name: 'XrScene',
  props: {
    /**
     * Options for the `@pmndrs/xr` store: session features (`handTracking`,
     * `planeDetection`, `hitTest`, `anchors`...) and input config. Defaults
     * to the device's native resolution (`frameBufferScaling: 'high'`) and
     * no fixed foveation (`foveation: 0`), for sharp text; lower them to
     * trade sharpness for GPU time.
     */
    options: { type: Object as PropType<Omit<XRStoreOptions<any>, 'emulate'>>, default: () => ({}) },
    /**
     * A WebXR emulator (a virtual Quest 3 with controllers, hands and a
     * synthetic room) from `createXrEmulator()` in `vue-xr-ui/emulator`.
     * Injected on localhost when no headset is found. None by default
     * (`false` also means none).
     */
    emulator: [Object, Boolean] as PropType<XrEmulator | false>,
    /**
     * In a passthrough (`immersive-ar`) session, clear to transparent and
     * hide `scene.background`, so the room shows through behind the UI. Both
     * come back when the session ends. `false` keeps the canvas colour.
     */
    passthrough: { type: Boolean, default: true },
    /**
     * Mirror the scene's controls into a visually hidden DOM tree next to the
     * canvas, so screen readers can read and press them (role, name, state,
     * in Tab order), and read out each control keyboard focus reaches.
     * Name a control that has no text with an `aria-label` attribute.
     * Read when the scene mounts.
     */
    screenReader: { type: Boolean, default: true },
    /** What screen readers call the scene: the name of the group its controls are in. */
    label: { type: String, default: '3D scene' },
  },
  emits: {
    /** A session started (VR or passthrough). */
    sessionStart: (_session: XRSession) => true,
    /** The session ended. */
    sessionEnd: () => true,
    /**
     * The user recentred the view (held the Meta button): the floor origin
     * moved to where they stand now. Content placed in front of the user
     * can be placed again; anchored content stays where it is in the room.
     */
    recenter: () => true,
  },
  setup(props, { slots, emit }) {
    const ctx = useTresContext()
    const controller = injectAppWide(XR_CONTROLLER) as InternalXrController | undefined
    if (!controller) throw new Error('[vue-xr-ui] Install the plugin first: app.use(createXrUi()).')

    const renderer = ctx.renderer.instance as WebGLRenderer
    renderer.xr.enabled = true
    renderer.localClippingEnabled = true
    renderer.setTransparentSort(reversePainterSortStable)

    const scene = ctx.scene.value
    const getCamera = () => ctx.camera.activeCamera.value!

    const store = createXRStore(renderer.domElement, scene, getCamera, renderer.xr, {
      handTracking: true,
      // Sharp text. The browser's default framebuffer on Quest is smaller
      // than the display, and three.js turns fixed foveation all the way up
      // (1), which blurs everything off-centre. A UI scene is cheap to draw,
      // so render at the device's native resolution with no foveation. Apps
      // that need the GPU time back can pass their own values in `options`.
      frameBufferScaling: 'high',
      foveation: 0,
      ...props.options,
      // TresJS already forwards mouse/touch events into the scene.
      htmlInput: false,
      // We inject the emulator ourselves, see runtime/emulator.ts.
      emulate: false,
    })
    const emulator = props.emulator as unknown
    // `false` was the 0.3 way to say "none", and still means that.
    if (emulator == null || emulator === false) {
      // no emulator
    } else if (typeof (emulator as XrEmulator).install !== 'function') {
      // The 0.3 API: `true` / options. Say how to move on rather than ignore it.
      console.warn(
        "[vue-xr-ui] <XrScene :emulator> takes createXrEmulator() from 'vue-xr-ui/emulator' since 0.4; true / options do nothing.",
      )
    } else {
      ;(emulator as XrEmulator).install(store).catch((error) => console.warn('[vue-xr-ui] Could not start the WebXR emulator.', error))
    }

    const callbacks = new Set<FrameCallback>()
    const hub: FrameHub = {
      add(cb) {
        callbacks.add(cb)
        return () => callbacks.delete(cb)
      },
    }
    provide(FRAME_HUB, hub)
    // Panel effects (runtime/effects.ts) animate on the GPU from one clock. Set from wall time, not summed per scene,
    // so two scenes on a page do not run it twice as fast; with reduced
    // motion it stands still.
    const reducedMotion = useXrReducedMotion()
    hub.add(() => {
      if (!reducedMotion.value) effectTime.value = (performance.now() - EFFECT_EPOCH) / 1000
    })
    const focusScope = createFocusScope()
    provide(FOCUS_SCOPE, focusScope)
    // Toasts and their history (useXrNotify), per scene like focus.
    provide(XR_NOTIFIER, createNotifier())
    // Tab, arrows, Enter and Space drive the scene's controls while the
    // canvas has focus (a click on it, or Tab from the page). At the last
    // control Tab leaves the canvas for the page; in a session it wraps.
    const canvas = renderer.domElement
    if (canvas.tabIndex < 0) canvas.tabIndex = 0
    const keyFocus = createKeyFocus(
      scene,
      focusScope,
      () => {
        if (typeof document !== 'undefined' && document.activeElement !== canvas) canvas.focus({ preventScroll: true })
      },
      () => renderer.xr.isPresenting,
    )
    provide(KEY_FOCUS, keyFocus)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      const used = event.key === 'Tab' ? keyFocus.move(event.shiftKey ? -1 : 1) : keyFocus.key(event.key)
      if (used) event.preventDefault()
    }
    canvas.addEventListener('keydown', onKeyDown)
    onBeforeUnmount(() => canvas.removeEventListener('keydown', onKeyDown))

    // Presses anywhere, for popups that close on a press outside. A listener
    // on the scene itself would make every mesh in it a pointer target, so
    // listen on the UI roots (already targets) and on the "void" object that
    // @pmndrs/pointer-events hits when a ray hits nothing.
    const downListeners = new Set<(event: ScenePointerEvent) => void>()
    const onDown = (event: unknown) => {
      for (const cb of [...downListeners]) cb(event as ScenePointerEvent)
    }
    const listenOn = (object: Object3D) => {
      object.addEventListener('pointerdown', onDown)
      return () => object.removeEventListener('pointerdown', onDown)
    }
    const stopVoid = listenOn(getVoidObject(scene))
    const presses: PressHub = {
      addRoot: listenOn,
      onDown(cb) {
        downListeners.add(cb)
        return () => downListeners.delete(cb)
      },
    }
    provide(PRESS_HUB, presses)
    // A pointer press hides the ring (it is for keyboard users) and moves
    // key focus to what it pressed, so Tab goes on from there. Not the
    // presses sphere pointers report on empty space whenever nothing is near
    // a hand (see XrSelect): those come all the time in a session.
    presses.onDown((event) => {
      if (event.details?.type === 'sphere' && (event.object as { isVoidObject?: boolean } | undefined)?.isVoidObject) return
      keyFocus.visible.value = false
      keyFocus.notePress(event.object)
    })
    // Focus moved out of the scene (into the page, another canvas): no ring
    // here. A text field's own input taking focus is still inside.
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget && keyFocus.current.value?.focus) return
      keyFocus.visible.value = false
    }
    canvas.addEventListener('focusout', onFocusOut)
    onBeforeUnmount(() => canvas.removeEventListener('focusout', onFocusOut))
    // Screen readers cannot see WebGL: keep a hidden DOM copy of the controls (runtime/a11y.ts).
    let mirror: ScreenReaderMirror | undefined
    const mountMirror = () => {
      const host = canvas.parentElement
      if (mirror || !props.screenReader || !host) return
      mirror = createScreenReaderMirror(keyFocus, {
        host,
        before: canvas.nextSibling,
        canvas,
        label: () => props.label,
        active: () => !renderer.xr.isPresenting,
      })
    }
    if (typeof document !== 'undefined') {
      mountMirror()
      onMounted(mountMirror)
    }
    onBeforeUnmount(() => mirror?.dispose())
    const viewer = () => (renderer.xr.isPresenting ? renderer.xr.getCamera() : getCamera())
    const recenterListeners = new Set<() => void>()
    // Before render, three.js has the XR camera at the first eye's pose (it
    // moves it to the centre between the eyes only while rendering), so take
    // the midpoint of the eyes ourselves: a panel facing the left eye is off
    // by ~2 degrees.
    const headPosition = (target: Vector3) => {
      const eyes = renderer.xr.isPresenting ? renderer.xr.getCamera().cameras : []
      if (eyes.length < 2) return viewer().getWorldPosition(target)
      target.addVectors(eyes[0]!.position, eyes[1]!.position).multiplyScalar(0.5)
      const parent = getCamera().parent
      if (parent) {
        parent.updateWorldMatrix(true, false)
        target.applyMatrix4(parent.matrixWorld)
      }
      return target
    }
    const view: XrView = {
      headPosition,
      headDirection: (target) => viewer().getWorldDirection(target),
      onRecenter(cb) {
        recenterListeners.add(cb)
        return () => recenterListeners.delete(cb)
      },
    }
    provide(XR_VIEW, view)
    provide(XR_WORKSPACE, createWorkspace(view))

    const planes = createPlaneTracker(store)
    provide(XR_PLANES, planes)

    const tracking = createTrackingGuard(store)

    const tick = (delta: number, frame: XRFrame | undefined) => {
      store.update(frame, delta)
      if (frame) tracking.update(frame)
      planes.update(frame)
      for (const cb of callbacks) cb(delta, frame)
    }

    // Outside XR, TresJS owns the loop and renders; we just hook in.
    let presenting = false
    useLoop().onBeforeRender(({ delta }) => {
      if (!presenting) tick(delta * 1000, undefined)
    })

    // Inside XR, window.requestAnimationFrame stops, so three.js's own loop
    // (renderer.setAnimationLoop, run on the XRSession's rAF) drives us.
    // Set it once, here, and never during a session: three.js restarts its
    // window-rAF loop on every setAnimationLoop call and stops it only on
    // `sessionstart`, so a call mid-session ran everything twice per frame
    // where window rAF keeps going (PC VR on desktop, the emulator). Outside
    // a session that window loop calls us too: TresJS renders then, so do
    // nothing.
    let prev: number | undefined
    renderer.setAnimationLoop((time, frame) => {
      if (!presenting || !renderer.xr.isPresenting) return
      const delta = prev == null ? 0 : time - prev
      prev = time
      tick(delta, frame)
      renderer.render(scene, getCamera())
    })
    const startXrLoop = () => {
      presenting = true
      prev = undefined
      ctx.renderer.loop.stop()
    }
    const stopXrLoop = () => {
      presenting = false
      ctx.renderer.loop.start()
    }

    // Passthrough: the compositor shows the camera feed wherever the frame
    // is transparent. TresCanvas clears with an opaque colour, so clear to
    // alpha 0 for the session and put the canvas colour back afterwards.
    let saved: { alpha: number; background: Scene['background'] } | undefined
    const showRoom = () => {
      saved = { alpha: renderer.getClearAlpha(), background: scene.background }
      renderer.setClearAlpha(0)
      scene.background = null
    }
    const hideRoom = () => {
      if (!saved) return
      renderer.setClearAlpha(saved.alpha)
      scene.background = saved.background
      saved = undefined
    }

    // A recentre (Meta button held) fires `reset` on the reference space.
    let space: XRReferenceSpace | undefined
    const onReset = () => {
      for (const cb of [...recenterListeners]) cb()
      emit('recenter')
    }
    const watchSpace = (next: XRReferenceSpace | undefined) => {
      if (next === space) return
      space?.removeEventListener('reset', onReset)
      space = next
      space?.addEventListener('reset', onReset)
    }

    const unsubscribe = store.subscribe((state, prev) => {
      watchSpace(state.originReferenceSpace)
      // @pmndrs/xr builds controllers, hands and their pointers once it knows
      // the scene origin (on the first XR frame), but only for input sources
      // that arrive after that. Sources the session reports up front (hands
      // already tracked at launch) would get no pointers at all. Re-announce
      // them once the origin is known.
      if (state.origin && state.origin !== prev.origin && state.inputSourceStates.length > 0) {
        queueMicrotask(() => store.setState({ inputSourceStates: [...store.getState().inputSourceStates] }))
      }
      if (state.session && !prev.session) {
        if (state.mode === 'immersive-ar' && props.passthrough) showRoom()
        startXrLoop()
        emit('sessionStart', state.session)
      } else if (!state.session && prev.session) {
        stopXrLoop()
        hideRoom()
        watchSpace(undefined)
        emit('sessionEnd')
      }
    })
    const detach = controller.attach(store)

    onBeforeUnmount(() => {
      unsubscribe()
      detach()
      stopVoid()
      renderer.setAnimationLoop(null)
      hideRoom()
      watchSpace(undefined)
      store.destroy()
    })

    return () => slots.default?.()
  },
})
