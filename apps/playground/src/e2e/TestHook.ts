import { defineComponent } from 'vue'
import { useTres } from '@tresjs/core'
import { Box3, Euler, Matrix4, Quaternion, Vector3, type Object3D, type WebGLRenderer } from 'three'
import { Component as UikitComponent, Input, Text } from '@pmndrs/uikit'
import { useXr, useXrFrame, useXrPlanes } from 'vue-xr-ui'

/**
 * Test-only bridge for the Playwright suite in `e2e/`. Mounted in dev builds
 * only (see App.vue). Exposes `window.__xrTest` with helpers to find UI by its
 * label, project it to screen pixels, and drive the IWER emulated headset.
 */
export default defineComponent({
  name: 'TestHook',
  setup() {
    const tres = useTres()
    const xr = useXr()
    const planes = useXrPlanes()

    const allTexts = (): Text[] => {
      const out: Text[] = []
      tres.scene.value.traverse((o: Object3D) => {
        if (o instanceof Text) out.push(o as Text)
      })
      return out
    }
    const textOf = (t: Text) => String((t.properties.value as { text?: unknown }).text ?? '')
    const findText = (label: string) => allTexts().find((t) => textOf(t) === label)
    const objectByPath = (path: string) => {
      let found: Object3D | undefined = tres.scene.value
      for (const name of path.split('.')) found = found?.getObjectByName(name)
      return found
    }

    /**
     * The component for a label: the text's parent if it is a uikit container.
     * `#name` finds a component by its three.js name (the `name` attr)
     * instead, and `#name.part` a named part inside it (a slider's `track`).
     */
    const targetFor = (label: string): UikitComponent => {
      // `@name`: a plain three.js object (a mesh), for popovers at 3D objects.
      // `@name.part`: a named object inside another (a handle of one XrTransformHandles among several).
      if (label.startsWith('@')) {
        const found = objectByPath(label.slice(1))
        if (!found) throw new Error(`No object "${label}"`)
        return found as unknown as UikitComponent
      }
      if (label.startsWith('#')) {
        let found: Object3D | undefined = tres.scene.value
        for (const name of label.slice(1).split('.')) found = found?.getObjectByName(name)
        if (!(found instanceof UikitComponent)) throw new Error(`No component "${label}"`)
        return found as unknown as UikitComponent
      }
      const text = findText(label)
      if (!text) throw new Error(`No text "${label}" in the scene`)
      return text.parentContainer.value ?? text
    }

    const rootOf = (c: UikitComponent): UikitComponent => {
      let node = c
      while (node.parentContainer.value) node = node.parentContainer.value
      return node
    }

    /**
     * World-space point on a uikit component's panel, `fx` of the way from
     * its left edge (0) to its right edge (1), vertically centred.
     */
    const worldPoint = (c: UikitComponent, fx = 0.5, fy = 0): Vector3 => {
      if (!(c instanceof UikitComponent)) {
        const box = new Box3().setFromObject(c as unknown as Object3D)
        // The middle of its front face (+z, toward the default viewer).
        return box.getCenter(new Vector3()).setZ(box.max.z).add(new Vector3((fx - 0.5) * (box.max.x - box.min.x), fy, 0))
      }
      const panel = c.globalPanelMatrix.value
      if (!panel) throw new Error('Component has no layout yet')
      // uikit sets a root's own matrix to its panel transform (scaled to the
      // panel size), so build the root's placement from position/rotation/scale.
      const root = rootOf(c)
      root.parent?.updateWorldMatrix(true, false)
      const placement = new Matrix4().compose(root.position, root.quaternion, root.scale)
      if (root.parent) placement.premultiply(root.parent.matrixWorld)
      // The panel matrix maps a unit square centred on the origin onto the panel.
      return new Vector3(fx - 0.5, fy, 0).applyMatrix4(placement.multiply(panel))
    }

    /** Moves a controller or hand in front of a point on a label and aims its ray at it. */
    const aim = (hand: 'left' | 'right', label: string, fx = 0.5) => {
      const target = worldPoint(targetFor(label), fx)
      const input = activeInput(hand)
      const from = target.clone().add(new Vector3(hand === 'left' ? -0.15 : 0.15, -0.1, 0.4))
      const q = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, target, new Vector3(0, 1, 0)))
      input.position.set(from.x, from.y, from.z)
      input.quaternion.set(q.x, q.y, q.z, q.w)
    }

    /**
     * Puts a hand in its default pose, palm down and pointing ahead, and
     * returns where its index fingertip sits relative to the hand origin.
     * Measured 30 cm in front of `near`, clear of the UI, or the fingertip
     * could press something on the way.
     */
    const measureFingertip = async (hand: 'left' | 'right', near: Vector3): Promise<Vector3> => {
      const handInput = device().hands[hand]
      if (!handInput) throw new Error(`No ${hand} hand`)
      handInput.poseId = 'default'
      handInput.quaternion.set(0, 0, 0, 1)
      const start = near.clone().add(new Vector3(0, 0, 0.3))
      handInput.position.set(start.x, start.y, start.z)
      // Joint poses reach the scene a frame or two later (the device applies
      // the move on its next frame, the joint objects follow the frame after),
      // so the tip has not moved yet one frame on: wait those out first, then
      // until it settles.
      await frames(3)
      let tip = fingertipWorld(hand)
      for (let i = 0; i < 10; i++) {
        await frames(1)
        const next = fingertipWorld(hand)
        const settled = next.distanceTo(tip) < 0.0005
        tip = next
        if (settled) break
      }
      return tip.sub(start)
    }

    /**
     * Aims and waits until the ray is actually on the target (a pointerenter
     * on it). Right after a session starts, controllers take a few frames to
     * get their pointers, and a slow machine takes longer.
     */
    const aimUntilHovered = async (hand: 'left' | 'right', label: string, fx = 0.5) => {
      const target = targetFor(label) as unknown as {
        addEventListener(type: string, l: () => void): void
        removeEventListener(type: string, l: () => void): void
      }
      // Point away first, so that a ray already on the target enters it again.
      const input = activeInput(hand)
      input.position.set(0, -10, 0)
      await frames(2)
      let hovered = false
      const onEnter = () => (hovered = true)
      target.addEventListener('pointerenter', onEnter)
      try {
        aim(hand, label, fx)
        for (let i = 0; i < 60 && !hovered; i++) await frames(1)
      } finally {
        target.removeEventListener('pointerenter', onEnter)
      }
      if (!hovered) throw new Error(`The ${hand} ray never reached "${label}"`)
    }

    const eventLog: string[] = []

    const activeInput = (hand: 'left' | 'right') => {
      const d = device()
      const input = d.primaryInputMode === 'hand' ? d.hands[hand] : d.controllers[hand]
      if (!input) throw new Error(`No ${hand} ${d.primaryInputMode}`)
      return input
    }

    /**
     * World position of a hand's index fingertip, read from the joint space
     * that @pmndrs/xr's touch pointer follows (so it is exactly what the
     * pointer sees, a frame late).
     */
    const fingertipWorld = (hand: 'left' | 'right'): Vector3 => {
      const session = xr.store.value?.getState().session
      const source = session && [...session.inputSources].find((s) => s.hand && s.handedness === hand)
      const joint = source?.hand?.get('index-finger-tip')
      let found: Object3D | undefined
      tres.scene.value.traverse((o: Object3D) => {
        if ((o as { xrSpace?: unknown }).xrSpace === joint && o.visible) found = o
      })
      if (!joint || !found) throw new Error(`No tracked ${hand} fingertip`)
      found.updateWorldMatrix(true, false)
      return new Vector3().setFromMatrixPosition(found.matrixWorld)
    }

    // Resolves after `n` rendered frames (XR frames during a session).
    const waiters: Array<{ left: number; resolve: () => void }> = []
    const frameTimes: number[] = []
    let lastFrame: XRFrame | undefined
    // Ticks during a session that came without an XRFrame: none, since
    // the loop runs once per XR frame (#61).
    let framelessTicks = 0
    useXrFrame((delta, frame) => {
      if (!frame && xr.session.value) framelessTicks++
      lastFrame = frame
      frameTimes.push(delta)
      if (frameTimes.length > 30) frameTimes.shift()
      for (const w of [...waiters]) if (--w.left <= 0) waiters.splice(waiters.indexOf(w), 1), w.resolve()
    })
    const frames = (n: number) => new Promise<void>((resolve) => waiters.push({ left: n, resolve }))

    const device = () => {
      const emulator = xr.store.value?.getState().emulator
      if (!emulator) throw new Error('Emulator is not running')
      return emulator
    }

    // Simulated tracking loss: the headset still lists the input source but
    // has no pose for it (a hand out of the cameras' view). IWER cannot do
    // that, so the frame's pose getters return nothing for its spaces.
    const untracked = new Set<XRHandedness>()
    let poseGetterPatched = false
    const untrackedSpaces = () => {
      const session = xr.store.value?.getState().session
      const spaces = new Set<XRSpace>()
      for (const source of session?.inputSources ?? []) {
        if (!untracked.has(source.handedness)) continue
        spaces.add(source.targetRaySpace)
        if (source.gripSpace) spaces.add(source.gripSpace)
        for (const joint of source.hand?.values() ?? []) spaces.add(joint)
      }
      return spaces
    }
    const patchPoseGetters = (frame: XRFrame) => {
      if (poseGetterPatched) return
      poseGetterPatched = true
      const proto = Object.getPrototypeOf(frame) as XRFrame
      const { getPose, getJointPose, fillPoses } = proto
      proto.getPose = function (space, base) {
        return untracked.size && untrackedSpaces().has(space) ? undefined : getPose.call(this, space, base)
      }
      if (getJointPose) {
        proto.getJointPose = function (joint, base) {
          return untracked.size && untrackedSpaces().has(joint) ? undefined : getJointPose.call(this, joint, base)
        }
      }
      if (fillPoses) {
        proto.fillPoses = function (spaces, base, out) {
          if (untracked.size) {
            const lost = untrackedSpaces()
            for (const space of spaces) if (lost.has(space)) return false
          }
          return fillPoses.call(this, spaces, base, out)
        }
      }
    }

    ;(window as unknown as { __xrTest: unknown }).__xrTest = {
      texts: () => allTexts().map(textOf),
      hasText: (label: string) => findText(label) != null,
      /** Whether a label is laid out and shown: no ancestor has display: none. */
      isShown(label: string) {
        let node: UikitComponent | undefined
        try {
          node = label.startsWith('#') ? targetFor(label) : findText(label)
        } catch {
          return false
        }
        if (!node) return false
        for (; node; node = node.parentContainer.value) {
          if ((node.properties.value as { display?: string }).display === 'none') return false
        }
        return true
      },
      state: () => ({
        presenting: xr.isPresenting.value,
        mode: xr.mode.value,
        emulator: xr.store.value?.getState().emulator != null,
      }),
      /** What the renderer clears to, and whether the scene has a background (passthrough hides both). */
      renderState: () => {
        const renderer = tres.renderer as unknown as WebGLRenderer
        return { clearAlpha: renderer.getClearAlpha(), background: tres.scene.value.background != null, foveation: renderer.xr.getFoveation() ?? null }
      },
      size: (label: string) => targetFor(label).size.value ?? null,
      /** The value of the text input inside a component (an <XrTextField>), and whether it has focus. */
      inputState: (label: string) => {
        let input: Input | undefined
        ;(targetFor(label) as unknown as Object3D).traverse((o) => {
          if (!input && o instanceof Input) input = o as Input
        })
        if (!input) throw new Error(`No input in "${label}"`)
        return { value: input.currentSignal.value, focused: input.hasFocus.value, selection: input.selectionRange.value }
      },
      /** A component's resolved background colour. */
      /** A uikit property of a label's component, as uikit resolved it (JSON-safe values only). */
      property: (label: string, key: string) => (targetFor(label).properties.value as Record<string, unknown>)[key] ?? null,
      /** The panel shader of a label's component: an effect name (`holo`), or null for uikit's own. */
      panelEffect(label: string) {
        const material = (targetFor(label).properties.value as { panelMaterialClass?: unknown }).panelMaterialClass
        if (typeof material !== 'function') return null
        const key = (new (material as new () => { customProgramCacheKey(): string })()).customProgramCacheKey()
        // vue-xr-ui-effect-<name>-<hash of the code>
        return key.match(/^vue-xr-ui-effect-(.+)-[a-z0-9]+$/)?.[1] ?? null
      },
      /** How many theme ornaments (decor) a label's component carries. */
      decorCount: (label: string) => targetFor(label).children.filter((c) => c.userData.xrDecor).length,
      /**
       * A plain three.js object by name (`a.b`: `b` inside `a`): whether it is in the scene, its world
       * position, whether it and its ancestors are visible,
       * its turn around the vertical axis (radians) and its world scale (x).
       */
      object(name: string) {
        const found = objectByPath(name)
        if (!found) return { inScene: false, visible: false, position: [0, 0, 0] as [number, number, number], yaw: 0, scale: 1 }
        let visible = true
        for (let o: Object3D | null = found; o; o = o.parent) visible &&= o.visible
        const p = found.getWorldPosition(new Vector3())
        const facing = new Vector3(0, 0, 1).applyQuaternion(found.getWorldQuaternion(new Quaternion()))
        const scale = found.getWorldScale(new Vector3()).x
        return { inScene: true, visible, position: [p.x, p.y, p.z] as [number, number, number], yaw: Math.atan2(facing.x, facing.z), scale }
      },
      /** Turns the root a label is in around the vertical axis (to look at its back). */
      turnRoot(label: string, yaw: number) {
        const root = rootOf(targetFor(label)) as unknown as Object3D
        root.rotation.y = yaw
        root.updateMatrixWorld(true)
      },
      /** Renders now and reads the RGBA pixel at a CSS point on the canvas (browser mode). */
      pixel(x: number, y: number): [number, number, number, number] {
        const renderer = tres.renderer as unknown as WebGLRenderer
        const camera = tres.camera.value!
        renderer.render(tres.scene.value, camera)
        const gl = renderer.getContext()
        const canvas = renderer.domElement
        const rect = canvas.getBoundingClientRect()
        const px = Math.round(((x - rect.left) / rect.width) * gl.drawingBufferWidth)
        const py = Math.round((1 - (y - rect.top) / rect.height) * gl.drawingBufferHeight)
        const out = new Uint8Array(4)
        gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out)
        return [out[0]!, out[1]!, out[2]!, out[3]!]
      },
      /** The control showing the keyboard focus ring: its label, or `#name` when it has a name. */
      keyFocus(): string | null {
        let found: string | null = null
        tres.scene.value.traverse((o: Object3D) => {
          if (found != null || o.name !== 'focus-ring' || !(o instanceof UikitComponent)) return
          // The ring's own display changes on the key press (a Vue flush); its
          // ancestors' `displayed` only at the next layout, but they rarely change.
          if ((o.properties.value as { display?: string }).display === 'none') return
          for (let p: Object3D | null = o.parent; p; p = p.parent) {
            if ((p as { displayed?: { value: boolean } }).displayed?.value === false) return
          }
          const control = o.parent as Object3D
          if (control.name) return void (found = `#${control.name}`)
          control.traverse((t) => {
            if (found == null && t instanceof Text && textOf(t as Text)) found = textOf(t as Text)
          })
        })
        return found
      },
      /** Loop ticks during a session that had no XRFrame (should stay 0). */
      framelessTicks: () => framelessTicks,
      /** Renders now (browser mode) and returns what that one frame cost. */
      renderStats() {
        const renderer = tres.renderer as unknown as WebGLRenderer
        renderer.render(tres.scene.value, tres.camera.value!)
        const { calls, triangles } = renderer.info.render
        return { calls, triangles, textures: renderer.info.memory.textures }
      },
      background: (label: string) => String((targetFor(label).properties.value as { backgroundColor?: unknown }).backgroundColor ?? ''),
      /** CSS pixel position of a point on a label's component (see worldPoint) on the 2D canvas. */
      screenPoint(label: string, fx = 0.5) {
        const camera = tres.camera.value
        if (!camera) throw new Error('No camera')
        const p = worldPoint(targetFor(label), fx).project(camera)
        const rect = tres.renderer.domElement.getBoundingClientRect()
        return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height }
      },
      /** Switches the emulated headset between controllers and tracked hands. */
      async setInputMode(mode: 'controller' | 'hand') {
        device().primaryInputMode = mode
        // Input sources swap over a few frames; wait until both are tracked.
        const ready = () => {
          const session = xr.store.value?.getState().session
          const sources = session ? [...session.inputSources] : []
          if (mode === 'controller') return sources.filter((s) => !s.hand).length === 2
          try {
            fingertipWorld('left')
            fingertipWorld('right')
            return true
          } catch {
            return false
          }
        }
        for (let i = 0; i < 120 && !ready(); i++) await frames(1)
        if (!ready()) throw new Error(`Input did not switch to ${mode}`)
        await frames(2)
      },
      aim,
      aimUntilHovered,
      /** Aims a controller at `fromFx` across a label, holds the trigger, sweeps to `toFx`, releases. */
      async rayDrag(hand: 'left' | 'right', label: string, fromFx: number, toFx: number) {
        const controller = device().controllers[hand]
        if (!controller) throw new Error(`No ${hand} controller`)
        aim(hand, label, fromFx)
        await frames(3)
        controller.updateButtonValue('trigger', 1)
        await frames(2)
        for (let i = 1; i <= 8; i++) {
          aim(hand, label, fromFx + ((toFx - fromFx) * i) / 8)
          await frames(1)
        }
        // Rest on the target before letting go, as a person would.
        await frames(3)
        controller.updateButtonValue('trigger', 0)
        await frames(2)
      },
      /**
       * Pokes a label with the index fingertip: the hand starts 5 cm in front
       * of it at `fromFx`, pushes 5 mm in, slides to `toFx` (a tap when they
       * are equal), and pulls back out.
       */
      async poke(hand: 'left' | 'right', label: string, fromFx = 0.5, toFx = fromFx) {
        const handInput = device().hands[hand]
        if (!handInput) throw new Error(`No ${hand} hand`)
        const component = targetFor(label)
        const tipOffset = await measureFingertip(hand, worldPoint(component, fromFx))
        const steps: Array<[number, number]> = [
          // The touch pointer goes down within 3 cm of the surface and, while
          // captured, lets go once the tip is 3 cm from where it went down,
          // either way: approach in steps small enough that the press starts
          // near the surface, so pushing 5 mm in does not release it.
          ...[0.05, 0.035, 0.02, 0.01, 0].map((d): [number, number] => [fromFx, d]),
          ...Array.from({ length: 8 }, (_, i): [number, number] => [fromFx + ((toFx - fromFx) * (i + 1)) / 8, -0.005]),
          // Captured, the press lasts while the tip stays within 3 cm of
          // where it went down (about 2 cm out): pull back well past that.
          ...[0, 0.02, 0.05, 0.08].map((d): [number, number] => [toFx, d]),
        ]
        // In and out along the panel's normal: a straight-z push at a turned
        // panel slides the touch point along it, which cancels a list item's press.
        const normal =
          component instanceof UikitComponent
            ? new Vector3(0, 0, 1).applyQuaternion((rootOf(component) as unknown as Object3D).getWorldQuaternion(new Quaternion()))
            : new Vector3(0, 0, 1)
        for (const [fx, depth] of steps) {
          const p = worldPoint(component, fx).sub(tipOffset).addScaledVector(normal, depth)
          handInput.position.set(p.x, p.y, p.z)
          await frames(1)
        }
        // The pointer sees the hand a frame or two late: let the pull-back
        // reach it (the release) before anything moves the hand again.
        await frames(3)
      },
      /**
       * A fast, deep poke as real fingers do it: from 5 cm out to `depth`
       * metres behind the surface in a few big steps, a short rest, and out.
       */
      async pokeThrough(hand: 'left' | 'right', label: string, depth = 0.02) {
        const handInput = device().hands[hand]
        if (!handInput) throw new Error(`No ${hand} hand`)
        const component = targetFor(label)
        const tipOffset = await measureFingertip(hand, worldPoint(component, 0.5))
        const normal =
          component instanceof UikitComponent
            ? new Vector3(0, 0, 1).applyQuaternion((rootOf(component) as unknown as Object3D).getWorldQuaternion(new Quaternion()))
            : new Vector3(0, 0, 1)
        for (const d of [0.05, 0.025, 0, -depth / 2, -depth, -depth, -depth, 0, 0.04, 0.08]) {
          const p = worldPoint(component, 0.5).sub(tipOffset).addScaledVector(normal, d)
          handInput.position.set(p.x, p.y, p.z)
          await frames(1)
        }
        await frames(3)
      },
      /** Pinches a hand for one frame: the hand's equivalent of a trigger click. */
      async pinch(hand: 'left' | 'right') {
        const handInput = device().hands[hand]
        if (!handInput) throw new Error(`No ${hand} hand`)
        handInput.updatePinchValue(1)
        await frames(2)
        handInput.updatePinchValue(0)
        await frames(2)
      },
      /** Makes the headset lose (false) or regain (true) tracking of a hand or controller. */
      async setTracked(hand: 'left' | 'right', tracked: boolean) {
        await frames(1)
        if (lastFrame) patchPoseGetters(lastFrame)
        if (tracked) untracked.delete(hand)
        else untracked.add(hand)
        await frames(3)
      },
      /** Whether a hand's or controller's model and pointers are shown (false while it is not tracked), null before it exists. */
      inputShown(hand: 'left' | 'right') {
        const session = xr.store.value?.getState().session
        const source = session && [...session.inputSources].find((s) => s.handedness === hand)
        let root: Object3D | undefined
        tres.scene.value.traverse((o: Object3D) => {
          if (!root && source && (o as { xrSpace?: unknown }).xrSpace === source.targetRaySpace) root = o
        })
        return root ? root.visible : null
      },
      exit: () => xr.exit(),
      /** Turns the emulated head to `yaw` degrees (0 = looking down -z, positive = to the left), level. */
      async turnHead(yaw: number) {
        const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (yaw * Math.PI) / 180)
        device().quaternion.set(q.x, q.y, q.z, q.w)
        await frames(2)
      },
      /** Moves the emulated head to a point in the session's floor space. */
      async moveHead(position: [number, number, number]) {
        device().position.set(...position)
        await frames(2)
      },
      /**
       * Puts a hand at a point (world) with a rotation, as Euler angles in
       * degrees applied in XYZ order to the default pose (palm down,
       * fingers ahead).
       */
      async poseHand(hand: 'left' | 'right', position: [number, number, number], euler: [number, number, number]) {
        const handInput = device().hands[hand]
        if (!handInput) throw new Error(`No ${hand} hand`)
        const q = new Quaternion().setFromEuler(new Euler(...(euler.map((d) => (d * Math.PI) / 180) as [number, number, number])))
        handInput.position.set(...position)
        handInput.quaternion.set(q.x, q.y, q.z, q.w)
        await frames(3)
      },
      /** The user recentres the view (Meta button held). */
      async recenter() {
        device().recenter()
        await frames(3)
      },
      /** Degrees between the way a label's panel faces (+z) and the direction to the head. */
      facingAngle(label: string) {
        const root = rootOf(targetFor(label)) as unknown as Object3D
        const facing = root.getWorldDirection(new Vector3())
        const camera = (tres.renderer as unknown as WebGLRenderer).xr.getCamera()
        const toHead = camera.getWorldPosition(new Vector3()).sub(worldPoint(targetFor(label)))
        return (facing.angleTo(toHead) * 180) / Math.PI
      },
      /** Detected planes: label, orientation, world centre and normal, size in metres. */
      planes: () =>
        planes.value.map((p) => ({
          label: p.label,
          orientation: p.orientation,
          center: p.center.toArray(),
          normal: p.normal.toArray(),
          size: [p.max.x - p.min.x, p.max.y - p.min.y],
        })),
      /** Head position and the level direction it looks in (unit, y = 0), in world space. */
      head() {
        const camera = (tres.renderer as unknown as WebGLRenderer).xr.getCamera()
        const position = camera.getWorldPosition(new Vector3())
        const forward = camera.getWorldDirection(new Vector3()).setY(0).normalize()
        return { position: position.toArray(), forward: forward.toArray() }
      },
      /** Starts logging pointer events on a label's component, as "type:pointerType". */
      recordEvents(label: string) {
        const target = targetFor(label) as unknown as {
          addEventListener(type: string, listener: (e: { pointerType?: string }) => void): void
        }
        for (const type of ['pointerenter', 'pointerdown', 'pointerup', 'click', 'pointerleave']) {
          target.addEventListener(type, (e) => eventLog.push(`${type}:${e.pointerType}`))
        }
      },
      events: () => [...eventLog],
      /**
       * Where a label's centre sits inside a container (a scrolling list's
       * window), from -0.5 (bottom edge) to 0.5 (top edge); outside that
       * range it is scrolled out of view.
       */
      inViewAt(label: string, container: string) {
        const c = targetFor(container)
        c.updateWorldMatrix(true, false)
        return worldPoint(targetFor(label)).applyMatrix4(c.matrixWorld.clone().invert()).y
      },
      /** World-space centre of a label's component, as [x, y, z]. */
      worldCenter: (label: string) => worldPoint(targetFor(label)).toArray(),
      /** World height of the bottom edge of a label's whole root (a window with its handle). */
      bottom: (label: string) => worldPoint(rootOf(targetFor(label)), 0.5, -0.5).y,
      /** Rotation of a label's root around the vertical axis, in radians (0 faces +z). */
      yaw(label: string) {
        const root = rootOf(targetFor(label)) as unknown as Object3D
        const facing = root.getWorldDirection(new Vector3())
        return Math.atan2(facing.x, facing.z)
      },
      /** Holds the trigger on a label and moves the controller by `delta` metres (ray stays parallel). */
      async rayCarry(hand: 'left' | 'right', label: string, delta: [number, number, number]) {
        const controller = device().controllers[hand]
        if (!controller) throw new Error(`No ${hand} controller`)
        await aimUntilHovered(hand, label)
        await frames(2)
        const start = new Vector3(controller.position.x, controller.position.y, controller.position.z)
        controller.updateButtonValue('trigger', 1)
        await frames(2)
        for (let i = 1; i <= 8; i++) {
          const p = start.clone().add(new Vector3(...delta).multiplyScalar(i / 8))
          controller.position.set(p.x, p.y, p.z)
          await frames(1)
        }
        await frames(3)
        controller.updateButtonValue('trigger', 0)
        await frames(2)
      },
      /**
       * Pinches with the fingertip 3 cm in front of a label and holds. IWER
       * reports the pinch (select) a frame before the fingers close, so the
       * fingertip, and whatever it grabbed, jumps toward the thumb right
       * after; this waits for that to settle. A real headset reports the
       * pinch once the fingers have met.
       */
      async pinchHold(hand: 'left' | 'right', label: string) {
        const handInput = device().hands[hand]
        if (!handInput) throw new Error(`No ${hand} hand`)
        const target = worldPoint(targetFor(label))
        const tipOffset = await measureFingertip(hand, target)
        const start = target.clone().sub(tipOffset).add(new Vector3(0, 0, 0.03))
        handInput.position.set(start.x, start.y, start.z)
        await frames(3)
        handInput.updatePinchValue(1)
        await frames(4)
      },
      /** Aims a controller at a label (at `fx` across it) until its ray is on it, and holds the trigger. */
      async rayHold(hand: 'left' | 'right', label: string, fx = 0.5) {
        const controller = device().controllers[hand]
        if (!controller) throw new Error(`No ${hand} controller`)
        await aimUntilHovered(hand, label, fx)
        await frames(2)
        controller.updateButtonValue('trigger', 1)
        await frames(3)
      },
      async releaseTrigger(hand: 'left' | 'right') {
        device().controllers[hand]?.updateButtonValue('trigger', 0)
        await frames(2)
      },
      /** Moves a hand, or a controller in controller mode, by `delta` metres over a few frames. */
      async moveHandBy(hand: 'left' | 'right', delta: [number, number, number]) {
        const handInput = activeInput(hand)
        const p0 = handInput.position
        const start = new Vector3(p0.x, p0.y, p0.z)
        for (let i = 1; i <= 8; i++) {
          const p = start.clone().add(new Vector3(...delta).multiplyScalar(i / 8))
          handInput.position.set(p.x, p.y, p.z)
          await frames(1)
        }
        await frames(3)
      },
      async releasePinch(hand: 'left' | 'right') {
        device().hands[hand]?.updatePinchValue(0)
        await frames(2)
      },
      frames,
      frameTime: () => frameTimes.reduce((a, b) => a + b, 0) / Math.max(1, frameTimes.length),
      /** Pulls the trigger: a quick click by default, or held for `holdMs`. */
      async pullTrigger(hand: 'left' | 'right', holdMs = 0) {
        const controller = device().controllers[hand]
        if (!controller) throw new Error(`No ${hand} controller`)
        controller.updateButtonValue('trigger', 1)
        await frames(2)
        const until = performance.now() + holdMs
        while (performance.now() < until) await frames(1)
        controller.updateButtonValue('trigger', 0)
        await frames(2)
      },
    }
    return () => null
  },
})
