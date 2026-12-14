import { defineComponent, h, markRaw, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from 'vue'
import {
  Box3,
  BoxGeometry,
  Color,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  Vector3,
  type Object3D,
} from 'three'
import { useXrTheme } from '../composables/useXrTheme'
import { useXrFrame } from '../composables/useXrFrame'
import { usePress, type ControlPointerEvent } from '../runtime/press'
import { aroundPivot, clamp, localBounds, stretch, turnAround, turnY, twoHanded, type Pose } from '../runtime/manipulate'

type Vec3 = [number, number, number]

/** The transform after a change: where the object is, its turn around the vertical axis and its uniform scale. */
export interface XrTransform {
  /** Position in the parent's frame, metres. */
  position: Vec3
  /** Turn around the vertical axis, radians. */
  yaw: number
  /** Uniform scale. */
  scale: number
}

/** What a manipulation does: `move` (grabbing the object), `rotate` or `scale` (a handle), `both-hands` (two pointers at once). */
export type XrTransformAction = 'move' | 'rotate' | 'scale' | 'both-hands'

/** How long the handles stay after the last pointer leaves, ms: time to reach a handle from the object. */
const LINGER = 400

// Unit shapes, scaled to the theme's sizes.
const cornerGeometry = new BoxGeometry(1, 1, 1)
const knobGeometry = new SphereGeometry(0.5, 16, 12)
const outlineGeometry = new EdgesGeometry(new BoxGeometry(1, 1, 1))
const hitMaterial = new MeshBasicMaterial({ visible: false })

/**
 * Lets the user move, turn and scale a 3D object: a model, a mesh, a group.
 *
 * ```vue
 * <XrTransformHandles v-model:position="where" v-model:yaw="turn" v-model:scale="size">
 *   <TresMesh><TresBoxGeometry :args="[0.2, 0.2, 0.2]" /><TresMeshStandardMaterial /></TresMesh>
 * </XrTransformHandles>
 * ```
 *
 * Grab the object to carry it: a controller ray and the trigger, a hand
 * pinching it up close or by its ray, or the mouse. While a pointer is on
 * it, a box shows around it: drag a corner to scale it, a knob on a
 * vertical edge to turn it. Hold it with both hands (or both controllers)
 * to move, turn and scale it at once, like stretching a photo.
 *
 * It stays upright: it turns around the vertical axis only. Transforms are
 * in the parent's frame; changes are emitted on release, so `v-model` does
 * not re-render every frame. Without `v-model` it keeps where it was put.
 */
export const XrTransformHandles = defineComponent({
  name: 'XrTransformHandles',
  inheritAttrs: false,
  props: {
    /** Where the object is, in scene metres (the parent's frame). Use with `v-model:position` to keep where the user put it. */
    position: { type: Array as unknown as PropType<Vec3>, default: () => [0, 0, 0] },
    /** Turn around the vertical axis, in radians. Use with `v-model:yaw`. */
    yaw: { type: Number, default: 0 },
    /** Uniform scale. Use with `v-model:scale`. */
    scale: { type: Number, default: 1 },
    /** The object can be carried by grabbing it. */
    movable: { type: Boolean, default: true },
    /** Show the turn knobs on the vertical edges; two hands turn it too. */
    rotatable: { type: Boolean, default: true },
    /** Show the corner handles that scale it; two hands scale it too. */
    scalable: { type: Boolean, default: true },
    /** Smallest scale the user can make it. */
    minScale: { type: Number, default: 0.25 },
    /** Largest scale the user can make it. */
    maxScale: { type: Number, default: 4 },
    /** When the box and its handles show: `hover` (while a pointer is on the object or it is held), `always`, or `never` (it still moves, and two hands still turn and scale it). */
    handles: { type: String as PropType<'hover' | 'always' | 'never'>, default: 'hover' },
    /** Space between the object and its box, in dmm (1 mm seen from 1 m: 10 is 1 cm). */
    padding: { type: Number, default: 10 },
  },
  emits: {
    /** Where it was put down (on release). */
    'update:position': (_position: Vec3) => true,
    /** Its new turn, in radians (on release). */
    'update:yaw': (_yaw: number) => true,
    /** Its new scale (on release). */
    'update:scale': (_scale: number) => true,
    /** A manipulation started: what it does. */
    start: (_action: XrTransformAction) => true,
    /** A manipulation ended (every pointer let go): the transform it left. */
    end: (_transform: XrTransform) => true,
  },
  setup(props, { slots, attrs, emit, expose }) {
    const theme = useXrTheme()
    const root = shallowRef<Object3D>()
    const content = shallowRef<Object3D>()

    // The live pose, kept outside Vue's reactivity: applied to the objects
    // directly on every move, emitted on release.
    const pose: Pose = { position: new Vector3(...props.position), yaw: props.yaw, scale: clamp(props.scale, props.minScale, props.maxScale) }
    const apply = () => {
      root.value?.position.copy(pose.position)
      root.value?.rotation.set(0, pose.yaw, 0)
      content.value?.scale.setScalar(pose.scale)
    }
    // A different value from the parent wins over what the user did (by value:
    // a template literal makes a new array on every parent render).
    watch(
      () => [...props.position],
      (p, old) => {
        if (old && p.every((v, i) => v === old[i])) return
        pose.position.set(p[0]!, p[1]!, p[2]!)
        apply()
      },
    )
    watch(() => props.yaw, (yaw) => ((pose.yaw = yaw), apply()))
    watch(() => props.scale, (scale) => ((pose.scale = clamp(scale, props.minScale, props.maxScale)), apply()))

    const toParent = (world: Vector3) => {
      const parent = root.value?.parent
      if (!parent) return world
      parent.updateWorldMatrix(true, false)
      return parent.worldToLocal(world)
    }

    // The object's box, in its own frame before scale (localBounds).
    const bounds = new Box3()
    const measure = () => (content.value ? localBounds(content.value, bounds) : bounds.makeEmpty())
    /** The box centre in the parent's frame. */
    const centre = (target: Vector3) => {
      bounds.getCenter(target).multiplyScalar(pose.scale)
      return turnY(target, pose.yaw).add(pose.position)
    }

    // --- Handles -----------------------------------------------------------
    const handles = markRaw(new Group())
    handles.name = 'transform-handles'
    const outlineMaterial = new LineBasicMaterial({ transparent: true, depthWrite: false })
    const outline = new LineSegments(outlineGeometry, outlineMaterial)
    outline.name = 'outline'
    ;(outline as { pointerEvents?: string }).pointerEvents = 'none'
    handles.add(outline)
    const materials: MeshBasicMaterial[] = []
    type Handle = { mesh: Mesh; kind: 'scale' | 'rotate'; sx: number; sy: number; sz: number; hovered: Set<number> }
    const handleList: Handle[] = []
    const hitGeometry = new SphereGeometry(1, 12, 8)
    const addHandle = (kind: Handle['kind'], name: string, sx: number, sy: number, sz: number) => {
      const material = new MeshBasicMaterial({ transparent: true, depthWrite: false })
      materials.push(material)
      const mesh = new Mesh(kind === 'scale' ? cornerGeometry : knobGeometry, material)
      mesh.name = name
      // Its own pointerEvents wins over the group's: kept in step with it in update().
      ;(mesh as { pointerEvents?: string }).pointerEvents = 'none'
      mesh.userData.xrHandle = true
      // A target at least the theme's smallest, though the handle is drawn small
      // (radius relative to the handle's own size: set in update()).
      const hit = new Mesh(hitGeometry, hitMaterial)
      hit.name = `${name}-target`
      hit.userData.xrHandle = true
      mesh.add(hit)
      handles.add(mesh)
      const handle: Handle = { mesh, kind, sx, sy, sz, hovered: new Set() }
      handleList.push(handle)
      return handle
    }
    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1
      const sy = i & 2 ? 1 : -1
      const sz = i & 4 ? 1 : -1
      addHandle('scale', `scale-${sy > 0 ? 'top' : 'bottom'}-${sz > 0 ? 'front' : 'back'}-${sx > 0 ? 'right' : 'left'}`, sx, sy, sz)
    }
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) addHandle('rotate', `rotate-${sz > 0 ? 'front' : 'back'}-${sx > 0 ? 'right' : 'left'}`, sx, 0, sz)

    // --- State ---------------------------------------------------------------
    /** Pointers over the object or its handles. */
    const over = new Set<number>()
    let lastOver = -Infinity
    let clock = 0
    /** Pointers holding the object, with where they went down and where they are (parent frame). */
    const holding = new Map<number, { from: Vector3; now: Vector3 }>()
    const active = ref<XrTransformAction | null>(null)
    /** The handle being dragged. */
    let dragged: Handle | undefined
    const start: Pose = { position: new Vector3(), yaw: 0, scale: 1 }
    const pivot = new Vector3()
    const grabFrom = new Vector3()
    const point = new Vector3()
    const next: Pose = { position: new Vector3(), yaw: 0, scale: 1 }

    const snapshot = () => {
      start.position.copy(pose.position)
      start.yaw = pose.yaw
      start.scale = pose.scale
      for (const p of holding.values()) p.from.copy(p.now)
    }
    const begin = (action: XrTransformAction) => {
      const first = active.value == null
      active.value = action
      measure()
      snapshot()
      if (first || action === 'both-hands') emit('start', action)
    }
    const finish = () => {
      active.value = null
      dragged = undefined
      const transform: XrTransform = { position: pose.position.toArray() as Vec3, yaw: pose.yaw, scale: pose.scale }
      emit('update:position', [...transform.position])
      emit('update:yaw', transform.yaw)
      emit('update:scale', transform.scale)
      emit('end', transform)
    }

    // Grabbing the object itself.
    const updateHold = () => {
      const [a, b] = [...holding.values()]
      if (!a) return
      if (b) {
        twoHanded(start, a.from, b.from, a.now, b.now, { move: props.movable, rotate: props.rotatable, scale: props.scalable, minScale: props.minScale, maxScale: props.maxScale }, next)
      } else {
        if (!props.movable) return
        next.position.copy(start.position).add(a.now).sub(a.from)
        next.yaw = start.yaw
        next.scale = start.scale
      }
      pose.position.copy(next.position)
      pose.yaw = next.yaw
      pose.scale = next.scale
      apply()
    }
    const grab = usePress({
      disabled: () => !props.movable && !(props.rotatable || props.scalable),
      onDown(event) {
        // Two hands at most; a handle being dragged has the object to itself.
        if (!event.point || event.pointerId == null || dragged || holding.size >= 2) return
        const at = toParent(event.point.clone())
        holding.set(event.pointerId, { from: at.clone(), now: at })
        // Grabbed again by a second pointer: start over from here, with both.
        // An object that does not move waits for the second one.
        if (holding.size === 2) begin('both-hands')
        else if (props.movable) begin('move')
      },
      onMove(event) {
        const held = event.pointerId != null ? holding.get(event.pointerId) : undefined
        if (!held || !event.point) return
        held.now.copy(toParent(point.copy(event.point)))
        updateHold()
      },
      onRelease: (event) => letGo(event.pointerId),
      onCancel: () => {
        // usePress does not say which pointer: drop them all.
        holding.clear()
        if (active.value) finish()
      },
    })
    const letGo = (pointerId: number | undefined) => {
      if (pointerId == null || !holding.delete(pointerId)) return
      if (!active.value) return
      if (holding.size === 0 || !props.movable) return finish()
      // One hand let go: carry on with the other from here.
      active.value = 'move'
      snapshot()
    }

    // Dragging a handle.
    const dragHandle = (handle: Handle) =>
      usePress({
        disabled: () => (handle.kind === 'scale' ? !props.scalable : !props.rotatable),
        onDown(event) {
          if (!event.point || holding.size > 0 || dragged) return
          dragged = handle
          begin(handle.kind)
          centre(pivot)
          grabFrom.copy(toParent(event.point.clone()))
        },
        onMove(event) {
          if (dragged !== handle || !event.point) return
          const now = toParent(point.copy(event.point))
          if (handle.kind === 'rotate') {
            const turn = turnAround(pivot, grabFrom, now)
            if (turn == null) return
            aroundPivot(start, pivot, pivot, turn, 1, next)
          } else {
            const factor = stretch(pivot, grabFrom, now)
            if (factor == null) return
            const scale = clamp(start.scale * factor, props.minScale, props.maxScale)
            aroundPivot(start, pivot, pivot, 0, scale / start.scale, next)
          }
          pose.position.copy(next.position)
          pose.yaw = next.yaw
          pose.scale = next.scale
          apply()
        },
        onRelease() {
          if (dragged === handle) finish()
        },
        onCancel() {
          if (dragged === handle) finish()
        },
      })

    // --- Wiring --------------------------------------------------------------
    type Listener = (event: never) => void
    const listeners: Array<[Object3D, string, Listener]> = []
    const listen = (object: Object3D, type: string, fn: (event: ControlPointerEvent & { stopPropagation?(): void }) => void) => {
      object.addEventListener(type as never, fn as Listener)
      listeners.push([object, type, fn as Listener])
    }
    const enter = (event: ControlPointerEvent) => {
      if (event.pointerId == null) return
      over.add(event.pointerId)
      lastOver = clock
    }
    const leave = (event: ControlPointerEvent) => {
      if (event.pointerId == null) return
      over.delete(event.pointerId)
      lastOver = clock
    }
    for (const handle of handleList) {
      const press = dragHandle(handle)
      const target = handle.mesh
      // Handled here, not also as a grab of the whole object.
      const stop = <T extends ControlPointerEvent & { stopPropagation?(): void }>(fn: (e: T) => void) => (e: T) => (e.stopPropagation?.(), fn(e))
      listen(target, 'pointerdown', stop(press.onPointerDown))
      listen(target, 'pointermove', stop(press.onPointerMove))
      listen(target, 'pointerup', stop(press.onPointerUp))
      listen(target, 'pointercancel', stop(press.onPointerCancel))
      listen(target, 'pointerenter', (e) => e.pointerId != null && handle.hovered.add(e.pointerId))
      listen(target, 'pointerleave', (e) => e.pointerId != null && handle.hovered.delete(e.pointerId))
    }

    onMounted(() => {
      const group = root.value!
      // Hand grabs are welcome here (UI roots deny them, see runtime/node.ts).
      ;(group as { pointerEventsType?: unknown }).pointerEventsType = 'all'
      group.add(handles)
      listen(group, 'pointerdown', grab.onPointerDown)
      listen(group, 'pointermove', grab.onPointerMove)
      listen(group, 'pointerup', grab.onPointerUp)
      listen(group, 'pointercancel', grab.onPointerCancel)
      listen(group, 'pointerenter', enter)
      listen(group, 'pointerleave', leave)
      apply()
      update()
    })
    onBeforeUnmount(() => {
      for (const [object, type, fn] of listeners) object.removeEventListener(type as never, fn)
      handles.removeFromParent()
      for (const m of materials) m.dispose()
      outlineMaterial.dispose()
      hitGeometry.dispose()
    })

    const shown = () => {
      if (props.handles === 'never' || (!props.rotatable && !props.scalable)) return false
      if (props.handles === 'always' || active.value != null) return true
      return over.size > 0 || clock - lastOver < LINGER
    }
    // Theme colours, parsed once per theme change rather than every frame.
    const idle = new Color()
    const lit = new Color()
    watch(
      theme,
      (t) => {
        idle.set(t.colors.text)
        lit.set(t.colors.primary)
      },
      { immediate: true },
    )
    const size = new Vector3()
    const mid = new Vector3()
    const update = () => {
      const show = shown() && !measure().isEmpty()
      handles.visible = show
      ;(handles as { pointerEvents?: string }).pointerEvents = show ? 'auto' : 'none'
      // Hidden handles must not catch pointers: the hit test ignores `visible`,
      // and each handle's own pointerEvents wins over the group's.
      for (const handle of handleList) {
        const enabled = handle.kind === 'scale' ? props.scalable : props.rotatable
        handle.mesh.visible = enabled
        ;(handle.mesh as { pointerEvents?: string }).pointerEvents = show && enabled ? 'auto' : 'none'
      }
      if (!show) return
      // Sizes in dmm, as seen from a metre: handles are things you reach for.
      const t = theme.value
      const dmm = 0.001
      const s = pose.scale
      bounds.getSize(size).multiplyScalar(s).addScalar(2 * props.padding * dmm)
      bounds.getCenter(mid).multiplyScalar(s)
      outline.position.copy(mid)
      outline.scale.copy(size)
      outlineMaterial.color.copy(active.value ? lit : idle)
      outlineMaterial.opacity = active.value ? 0.9 : 0.45
      // Corners drawn at 0.3 of the smallest target, knobs a little smaller; hit at the full target.
      const target = t.interaction.minTarget * dmm
      for (const handle of handleList) {
        handle.mesh.position.set(mid.x + (handle.sx * size.x) / 2, mid.y + (handle.sy * size.y) / 2, mid.z + (handle.sz * size.z) / 2)
        const on = dragged === handle || handle.hovered.size > 0
        const drawn = target * (handle.kind === 'scale' ? 0.3 : 0.38) * (on ? 1.3 : 1)
        handle.mesh.scale.setScalar(drawn)
        handle.mesh.children[0]!.scale.setScalar(target / 2 / drawn)
        const material = handle.mesh.material as MeshBasicMaterial
        material.color.copy(on ? lit : idle)
        material.opacity = on ? 1 : 0.85
      }
    }
    useXrFrame((delta) => {
      clock += delta
      update()
    })

    expose({
      /** The live transform (what it shows now, also mid-drag). */
      transform: (): XrTransform => ({ position: pose.position.toArray() as Vec3, yaw: pose.yaw, scale: pose.scale }),
    })

    return () => h('TresGroup', { ...attrs, ref: root }, [h('TresGroup', { ref: content }, slots.default?.())])
  },
})
