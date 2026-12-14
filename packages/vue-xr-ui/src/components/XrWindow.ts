import { computed, defineComponent, getCurrentInstance, h, inject, onBeforeUnmount, provide, ref, shallowRef, watch, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { Quaternion, Vector3, type Object3D } from 'three'
import { pixelSizeAt } from '@vue-xr-ui/tokens'
import { useXrTheme } from '../composables/useXrTheme'
import { useXrAnchor } from '../composables/useXrAnchor'
import { useXrFrame } from '../composables/useXrFrame'
import { FRAME_HUB, PRESS_HUB, SURFACE_HOST, XR_ARC, WINDOW_BOTTOM_ROOM, XR_PLANES, XR_VIEW } from '../runtime/context'
import { XR_WORKSPACE, type WorkspaceWindow } from '../runtime/workspace'
import { X_ICON } from '../runtime/icons'
import { snapToPlanes, type XrSnapTarget } from '../runtime/planes'
import { layoutProps } from '../runtime/layout'
import { useChildNode, useUikitNode } from '../runtime/node'
import { usePress, type ControlPointerEvent } from '../runtime/press'
import { partsProp, type XrParts } from '../runtime/parts'
import { XrPanel } from './XrPanel'
import { XrBox } from './XrBox'
import { XrButton } from './XrButton'
import { useComponentStyle } from '../runtime/style'

type Vec3 = [number, number, number]

/**
 * A panel you can pick up and put somewhere else, like a window in the
 * Quest home: a handle bar under it moves it.
 *
 * ```vue
 * <XrWindow v-model:position="where" :width="480">...</XrWindow>
 * ```
 *
 * Grab the handle with a controller ray (trigger), a hand ray or a pinch
 * on the handle itself, or the mouse; the window follows and turns to face
 * you. Without `v-model:position` it still moves and keeps its new place.
 * Place it at the top level of the scene (not inside another panel).
 *
 * Every window of a scene joins its workspace (`useXrWorkspace()`): the
 * last one used is active, the other closable ones dim a little while more
 * than one is open, and `recenter()` / `layout()` / `restore()` act on them together.
 * With `closable` it gets a close button (`v-model:open`). A window with
 * no `position` that opens while others are open finds a free place in
 * front of the viewer instead of covering them.
 */
export const XrWindow = defineComponent({
  name: 'XrWindow',
  inheritAttrs: false,
  props: {
    ...layoutProps,
    /** Where the window is, in scene metres. Use with `v-model:position` to keep where the user put it. */
    position: { type: Array as unknown as PropType<Vec3>, default: () => [0, 1.4, -1] },
    /** Background: `surface`, `raised` or `sunken` (see XrPanel). */
    variant: { type: String as PropType<'surface' | 'raised' | 'sunken'>, default: 'surface' },
    /** Reading distance in metres. Scales the window to keep the same angular size. */
    distance: Number,
    /** Lit material preset for the background (see XrPanel). */
    material: String as PropType<'glass' | 'metal' | 'plastic'>,
    /** Show the handle and allow moving. */
    movable: { type: Boolean, default: true },
    /**
     * Stick to real surfaces while it is carried (passthrough on a Quest 3,
     * from the room setup): `true` for walls and tables, or a list of plane
     * labels (`['wall', 'window', 'table']`). On a wall it lies flat, facing
     * into the room; on a table it stands on its bottom edge, facing you.
     */
    snap: { type: [Boolean, Array] as PropType<XrSnapTarget>, default: false },
    /** How close, in metres, the window must come to a surface to stick to it. */
    snapDistance: { type: Number, default: 0.15 },
    /**
     * Keep the window where the user puts it down, under this name, across
     * sessions and reloads: a persistent WebXR anchor on a Quest, the pose in
     * the floor space elsewhere. It wins over `position` once placed. Set it
     * once; `useXrAnchor(name).forget()` drops the saved place.
     */
    anchor: String,
    /** Whether the window is shown. Use with `v-model:open`; the close button and `useXrWorkspace().setOpen` change it. */
    open: { type: Boolean, default: true },
    /**
     * Show a close button next to the handle. It sets `open` to false (and emits `close`).
     * A closable window is one of a set: it dims while another window is the active one.
     */
    closable: Boolean,
    /**
     * Raw uikit properties per inner part, merged after the defaults: `handle` (the drag target under the window),
     * `bar` (the bar drawn in it), `close` (the close button), `inactive` (merged on a `closable` window while another one is active; default `{ opacity: 0.8 }`).
     */
    parts: partsProp<'handle' | 'bar' | 'close' | 'inactive'>(),
  },
  emits: {
    /** Where the window was put down (on release). */
    'update:position': (_position: Vec3) => true,
    /** The window stuck to a surface (its label: `wall`, `table`...) or came off it (`null`), while carried. */
    snap: (_label: string | null) => true,
    /**
     * The window was put somewhere: put down by the user, or moved by `useXrWorkspace` (recenter, restore) or to a
     * free place when it opened. Its world position and its rotation around the vertical axis, in radians.
     */
    place: (_placement: { position: Vec3; yaw: number }) => true,
    /** Shown or hidden (close button, `useXrWorkspace().setOpen`, `restore`). */
    'update:open': (_open: boolean) => true,
    /** The close button was pressed. */
    close: () => true,
  },
  setup(props, { slots, emit, attrs }) {
    const styled = useComponentStyle('XrWindow', props)
    const theme = useXrTheme()
    const view = inject(XR_VIEW, undefined)
    const workspace = inject(XR_WORKSPACE, undefined)
    // `position` left out: the window may go wherever there is room.
    const explicitPosition = 'position' in (getCurrentInstance()?.vnode.props ?? {})
    // Inside <XrArc> without a position, the arc places it until it is moved by hand.
    const arc = explicitPosition ? undefined : inject(XR_ARC, undefined)
    const shown = ref(props.open)
    // Set once the workspace member exists (below); the properties are read before that.
    const inactive = shallowRef<() => boolean>(() => false)
    watch(
      () => props.open,
      (open) => {
        if (open === shown.value) return
        shown.value = open
        onOpened(open)
      },
    )

    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          pixelSize: pixelSizeAt(props.distance ?? t.viewingDistance),
          flexDirection: 'column',
          alignItems: 'center',
          gap: t.space[3],
          display: shown.value ? 'flex' : 'none',
          ...(inactive.value() ? { opacity: 0.8, ...styled.parts.inactive } : {}),
        }
      },
    )

    provide(SURFACE_HOST, node)
    // Bottom ornaments push the handle down (largest wins).
    const bottomRooms = shallowRef(new Map<object, number>())
    const bottomRoom = () => Math.max(0, ...bottomRooms.value.values())
    provide(WINDOW_BOTTOM_ROOM, {
      set(owner, dmm) {
        if (bottomRooms.value.get(owner) === dmm) return
        bottomRooms.value = new Map(bottomRooms.value).set(owner, dmm)
      },
      remove(owner) {
        if (!bottomRooms.value.has(owner)) return
        const next = new Map(bottomRooms.value)
        next.delete(owner)
        bottomRooms.value = next
      },
    })

    // Where the window was moved to by hand. Kept outside Vue's reactivity:
    // it is applied to the object directly every move, and re-renders read it.
    let placed: Vec3 | undefined
    let yaw: number | undefined
    // The `position` prop as last seen, by value: a template literal makes a
    // new array on every parent render, which must not undo a move.
    let seen: Vec3 = [...props.position]
    const grabOffset = new Vector3()
    const point = new Vector3()
    const head = new Vector3()
    const dragging = ref(false)

    const toParent = (world: Vector3) => (node.parent ? node.parent.worldToLocal(world) : world)
    const toWorld = (local: Vector3) => (node.parent ? node.parent.localToWorld(local) : local)

    // Planes are tracked only while some window wants to snap.
    const planeTracker = inject(XR_PLANES, undefined)
    let releasePlanes: (() => void) | undefined
    watch(
      () => props.snap !== false && (props.snap === true || props.snap.length > 0),
      (on) => {
        releasePlanes?.()
        releasePlanes = on ? planeTracker?.use() : undefined
      },
      { immediate: true },
    )
    onBeforeUnmount(() => releasePlanes?.())
    let snapped: string | null = null
    let moved = false
    const world = new Vector3()

    // An anchored window follows its anchor whenever it is not being carried.
    const anchor = props.anchor ? useXrAnchor(props.anchor) : undefined
    const anchorPosition = new Vector3()
    const anchorRotation = new Quaternion()
    const facing = new Vector3()
    if (anchor) {
      useXrFrame(() => {
        if (!anchor.anchored.value || dragging.value) return
        arc?.release(node)
        anchor.matrix.decompose(anchorPosition, anchorRotation, facing)
        const p = toParent(anchorPosition)
        facing.set(0, 0, 1).applyQuaternion(anchorRotation)
        yaw = Math.atan2(facing.x, facing.z)
        node.position.copy(p)
        node.rotation.set(0, yaw, 0)
        placed = [p.x, p.y, p.z]
      })
    }

    const onDown = (event: ControlPointerEvent) => {
      if (!event.point) return
      if (workspace) workspace.activate(member)
      dragging.value = true
      grabOffset.copy(node.position).sub(toParent(point.copy(event.point)))
    }
    const onMove = (event: ControlPointerEvent) => {
      if (!event.point) return
      // A ray keeps its grab point at the same distance along the ray (see
      // @pmndrs/pointer-events pointer capture), so the window swings with
      // the controller; a hand or the mouse carries it along directly.
      const p = toParent(point.copy(event.point)).add(grabOffset)
      let stuck: ReturnType<typeof snapToPlanes>
      if (view && planeTracker && releasePlanes && planeTracker.planes.value.length > 0) {
        const halfHeight = ((node.size.value?.[1] ?? 0) * pixelSizeAt(props.distance ?? theme.value.viewingDistance)) / 2
        stuck = snapToPlanes(toWorld(world.copy(p)), planeTracker.planes.value, props.snap, props.snapDistance, halfHeight, view.headPosition(head))
      }
      const label = stuck ? stuck.plane.label || stuck.plane.orientation : null
      if (label !== snapped) {
        snapped = label
        emit('snap', label)
      }
      if (stuck) {
        // Yaw is in world space; assumes an unrotated parent, like the facing below.
        p.copy(toParent(world.copy(stuck.position)))
        yaw = stuck.yaw
        node.rotation.set(0, yaw, 0)
      } else if (view) {
        // Turn to face the viewer, around the vertical axis only.
        toParent(view.headPosition(head))
        yaw = Math.atan2(head.x - p.x, head.z - p.z)
        node.rotation.set(0, yaw, 0)
      }
      node.position.copy(p)
      placed = [p.x, p.y, p.z]
      moved = true
    }
    // The world centre. Not getWorldPosition: a uikit root's matrix also
    // holds its anchor offset.
    const worldCentre = (target: Vector3) => toWorld(target.copy(node.position))
    const commit = () => {
      if (!placed) return
      emit('update:position', [...placed])
      worldCentre(world)
      emit('place', { position: [world.x, world.y, world.z], yaw: yaw ?? 0 })
      if (anchor) void anchor.place(world.clone(), new Quaternion().setFromAxisAngle(facing.set(0, 1, 0), yaw ?? 0))
      arc?.release(node)
      workspace?.touch()
    }
    const onRelease = () => {
      dragging.value = false
      // A tap on the handle is not a move: do not re-place (or re-anchor) it.
      if (!placed || !moved) return
      moved = false
      commit()
    }

    const parentQuaternion = new Quaternion()
    const parentYaw = () => {
      if (!node.parent) return 0
      node.parent.getWorldQuaternion(parentQuaternion)
      facing.set(0, 0, 1).applyQuaternion(parentQuaternion)
      return Math.atan2(facing.x, facing.z)
    }
    const metres = () => pixelSizeAt(props.distance ?? theme.value.viewingDistance)
    const member: WorkspaceWindow = {
      name: () => (typeof attrs.name === 'string' ? attrs.name : undefined),
      open: () => shown.value,
      setOpen(open) {
        if (open === shown.value) return
        shown.value = open
        emit('update:open', open)
        onOpened(open)
      },
      placement: () => ({ position: worldCentre(new Vector3()), yaw: (yaw ?? node.rotation.y) + parentYaw() }),
      size: () => {
        const size = node.size.value
        return size && size[0] > 0 ? [size[0] * metres(), size[1] * metres()] : undefined
      },
      place(position, newYaw) {
        findSpot = false
        const p = toParent(point.copy(position))
        node.position.copy(p)
        // World yaw to the parent's frame (an <XrArc> may be turned).
        yaw = newYaw - parentYaw()
        node.rotation.set(0, yaw, 0)
        placed = [p.x, p.y, p.z]
        commit()
      },
    }
    // Waiting for a size to find a free place (a new window without `position`).
    let findSpot = false
    // The arc it is in, only if it is one of the arc's own children (not deeper inside).
    const inArc = ref(!!arc)
    if (arc) {
      useXrFrame(() => {
        if (inArc.value && node.parent && !arc.owns(node.parent)) inArc.value = false
      })
    }
    function onOpened(open: boolean) {
      if (open) {
        workspace?.activate(member)
        if (!explicitPosition && !inArc.value && !props.anchor && !placed) findSpot = true
      }
      workspace?.touch()
    }
    const dimmed = computed(() => !!workspace && props.closable && workspace.crowded.value && shown.value && !workspace.isActive(member))
    inactive.value = () => dimmed.value
    if (workspace) {
      onBeforeUnmount(workspace.register(member))
      if (shown.value) onOpened(true)
      // Any press on the window (not only its handle) makes it the active one.
      const presses = inject(PRESS_HUB, undefined)
      if (presses) {
        const stop = presses.onDown((event) => {
          for (let o = event.object as Object3D | null | undefined; o; o = o.parent) {
            if (o === node) return workspace.activate(member)
          }
        })
        onBeforeUnmount(stop)
      }
      const frames = inject(FRAME_HUB, undefined)
      if (frames) {
        const stop = frames.add(() => {
          if (!findSpot || !shown.value) return
          const size = member.size()
          if (!size) return
          findSpot = false
          const othersOpen = workspace.api.windows.value.filter((w) => w.open).length > 1
          if (!othersOpen) return
          const spot = workspace.freeSpot(member, size)
          if (spot) member.place(spot.position, spot.yaw)
        })
        onBeforeUnmount(stop)
      }
    }
    const close = () => {
      emit('close')
      member.setOpen(false)
    }

    return () => {
      // A different `position` from the parent wins over where it was dragged.
      if (props.position.some((v, i) => v !== seen[i])) {
        seen = [...props.position]
        if (!placed || placed.some((v, i) => v !== seen[i])) placed = undefined
      }
      const { position: _p, movable: _m, distance: _d, parts: _parts, open: _o, closable: _c, ...panelProps } = props
      const children = [h(XrPanel, { ...panelProps, ui: styled.ui }, slots)]
      const handle = props.movable ? h(XrWindowHandle, { dragging: dragging.value, room: props.closable ? 0 : bottomRoom(), parts: styled.parts, onDown, onMove, onRelease }) : null
      if (props.closable) {
        const t = theme.value
        children.push(
          h(XrBox, { ui: { flexDirection: 'row', alignItems: 'center', gap: t.space[2], ...(bottomRoom() > 0 ? { marginTop: bottomRoom() } : {}) } }, () => [
            h(XrButton, { name: 'close', 'aria-label': 'Close', variant: 'secondary', size: 'sm', icon: X_ICON, ui: { borderRadius: t.radius.full, ...styled.parts.close }, onClick: close }),
            handle,
          ]),
        )
      } else if (handle) children.push(handle)
      return render(children, {
        ...attrs,
        ...(inArc.value && !placed ? {} : { position: placed ?? props.position }),
        ...(yaw != null ? { rotation: [0, yaw, 0] } : {}),
      })
    }
  },
})

/** The bar under a window. Its target is much larger than the bar itself. */
const XrWindowHandle = defineComponent({
  name: 'XrWindowHandle',
  props: {
    dragging: Boolean,
    /** Extra space above it, for a bottom ornament. */
    room: { type: Number, default: 0 },
    parts: { type: Object as PropType<XrParts<'handle' | 'bar'>>, default: () => ({}) },
    onDown: { type: Function as PropType<(e: ControlPointerEvent) => void>, required: true },
    onMove: { type: Function as PropType<(e: ControlPointerEvent) => void>, required: true },
    onRelease: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const theme = useXrTheme()
    const press = usePress({
      disabled: () => false,
      onDown: (e) => props.onDown(e),
      onMove: (e) => props.onMove(e),
      onRelease: () => props.onRelease(),
    })
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          width: 160,
          height: t.interaction.minTarget,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: t.radius.full,
          cursor: props.dragging ? 'grabbing' : 'grab',
          hover: { backgroundColor: t.colors.ghostHover },
          // UI ignores grab pointers (see runtime/node.ts), but a handle is
          // exactly what a pinch should grab.
          pointerEventsType: 'all',
          ...(props.room > 0 ? { marginTop: props.room } : {}),
          ...props.parts.handle,
          ...press,
        }
      },
    )
    node.name = 'handle'
    useChildNode(node, () => {
      const t = theme.value
      const c = t.colors
      return {
        width: props.dragging ? 120 : 96,
        height: 10,
        borderRadius: t.radius.full,
        backgroundColor: props.dragging ? c.primary : c.textMuted,
        backgroundOpacity: props.dragging ? 1 : 0.6,
        ...props.parts.bar,
      }
    })
    return () => render()
  },
})
