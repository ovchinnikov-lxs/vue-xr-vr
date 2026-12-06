import { computed, defineComponent, Fragment, h, inject, markRaw, onBeforeUnmount, provide, ref, watch, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { Box3, Vector3, type Object3D } from 'three'
import { pixelSizeAt } from '@vue-xr-ui/tokens'
import { useXrTheme } from '../composables/useXrTheme'
import { FRAME_HUB, PRESS_HUB, RENDER_LAYER, UIKIT_PARENT, XR_VIEW, type ScenePointerEvent } from '../runtime/context'
import { ROOT_DEFAULTS, useUikitNode } from '../runtime/node'
import { usePopupLayer, type PopupPlacement } from '../runtime/popup'
import { usePress } from '../runtime/press'
import { partsProp } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'
import { XrPanel } from './XrPanel'

const box = new Box3()
const head = new Vector3()
const at = new Vector3()
const center = new Vector3()
const size = new Vector3()
const side = new Vector3()
const up = new Vector3(0, 1, 0)

/**
 * A floating panel that opens at what it wraps, or at any 3D object: a
 * context menu, a few settings for one item, details on a lamp you pressed.
 *
 * ```vue
 * <XrPopover v-model:open="menu" placement="right">
 *   <XrButton :icon="Ellipsis" />
 *   <template #content="{ close }">
 *     <XrListItem label="Rename" @click="rename(), close()" />
 *     <XrListItem label="Delete" @click="remove(), close()" />
 *   </template>
 * </XrPopover>
 *
 * <!-- At a 3D object: open it from the object's own click. -->
 * <TresMesh ref="lamp" @click="lampOpen = true">…</TresMesh>
 * <XrPopover v-model:open="lampOpen" :target="lamp">
 *   <template #content>…</template>
 * </XrPopover>
 * ```
 *
 * Wrapping UI, a press on it toggles the popover (`toggle`). It closes on a
 * press anywhere outside it (other UI or empty space), on Escape, when what
 * it wraps is hidden or scrolled away, and through `close` in the slot. It
 * is a layout root of its own, drawn over the UI around it and not clipped
 * by a scrolling list; it moves with a window that is carried. At a 3D
 * object it sits beside the object's bounding box and faces the viewer.
 */
export const XrPopover = defineComponent({
  name: 'XrPopover',
  inheritAttrs: false,
  props: {
    /** Whether it is open. Use with `v-model:open`. */
    open: Boolean,
    /** Which side it opens on: `bottom`, `top`, `left` or `right` of the anchor. */
    placement: { type: String as PropType<PopupPlacement>, default: 'bottom' },
    /** A three.js object to open at, instead of what the popover wraps. Place such a popover anywhere in the scene. */
    target: Object as PropType<Object3D>,
    /** A press on what it wraps opens and closes it. `false`: only `v-model:open` does. */
    toggle: { type: Boolean, default: true },
    /** Width of the panel in dmm; it fits its content by default. */
    width: Number,
    /** Space between the anchor and the panel, in dmm. Defaults to the theme's spacing step 2. */
    gap: Number,
    /** Close on a press outside it. */
    closeOnPressOutside: { type: Boolean, default: true },
    /** Close on Escape (desktop keyboard). */
    closeOnEscape: { type: Boolean, default: true },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties for the wrapper, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part: `popover` (the floating panel). */
    parts: partsProp<'popover'>(),
  },
  emits: {
    /** Opened or closed (`v-model:open`). */
    'update:open': (_open: boolean) => true,
    /** The popover closed: `outside` (a press elsewhere), `escape`, `hidden` (its anchor went away), `toggle` (a press on what it wraps) or `close` (the slot's `close()`). */
    close: (_reason: 'outside' | 'escape' | 'hidden' | 'toggle' | 'close') => true,
  },
  setup(props, { slots, emit, attrs, expose }) {
    const styled = useComponentStyle('XrPopover', props)
    const theme = useXrTheme()
    const presses = inject(PRESS_HUB, undefined)
    const frames = inject(FRAME_HUB, undefined)
    const view = inject(XR_VIEW, undefined)
    const layer = inject(RENDER_LAYER, undefined)
    const atObject = props.target != null || inject(UIKIT_PARENT, undefined) == null
    // Open state of its own too, so it works without v-model.
    const isOpen = ref(props.open)
    watch(
      () => props.open,
      (open) => (isOpen.value = open),
    )
    const setOpen = (open: boolean, reason?: 'outside' | 'escape' | 'hidden' | 'toggle' | 'close') => {
      if (open === isOpen.value) return
      isOpen.value = open
      emit('update:open', open)
      if (!open && reason) emit('close', reason)
    }
    const close = (reason: 'outside' | 'escape' | 'hidden' | 'toggle' | 'close' = 'close') => setOpen(false, reason)

    const gap = () => props.gap ?? theme.value.space[2]!
    let anchorNode: Object3D | undefined
    let layerRoot: Object3D

    // Sphere pointers report a press on empty space whenever nothing is near
    // the hand (see XrSelect): only a sphere press on something is outside.
    const onSceneDown = (event: ScenePointerEvent) => {
      if (!props.closeOnPressOutside) return
      if (event.details?.type === 'sphere' && (event.object as { isVoidObject?: boolean } | undefined)?.isVoidObject) return
      for (let o: Object3D | null | undefined = event.object; o; o = o.parent) if (o === anchorNode || o === layerRoot || o === props.target) return
      close('outside')
    }
    // Capture phase, stopped: one Escape closes the popover, not also the dialog around it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !props.closeOnEscape) return
      event.stopImmediatePropagation()
      close('escape')
    }
    let stop: (() => void) | undefined
    watch(
      isOpen,
      (open) => {
        stop?.()
        stop = undefined
        if (!open) return
        const stopDown = presses?.onDown(onSceneDown)
        if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true)
        stop = () => {
          stopDown?.()
          if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true)
        }
      },
      { immediate: true },
    )
    onBeforeUnmount(() => stop?.())

    const panel = (slotProps: { close: () => void }) =>
      h(
        XrPanel,
        {
          name: 'popover',
          variant: 'raised',
          padding: 3,
          gap: 1,
          ...(props.width != null ? { width: props.width } : {}),
          ui: { ...styled.parts.popover, display: isOpen.value ? 'flex' : 'none' },
        },
        () => slots.content?.(slotProps),
      )
    const slotProps = { close: () => close('close') }

    if (!atObject) {
      // Wrapping UI: a container around the slot is the anchor.
      const press = usePress({ disabled: () => !props.toggle, onPress: () => (isOpen.value ? close('toggle') : setOpen(true)) })
      const { node, render } = useUikitNode(
        (initial) => new Container(initial),
        () => ({ flexDirection: 'column', ...(props.toggle ? press : {}), ...styled.ui }),
      )
      anchorNode = node
      const popup = usePopupLayer(node, {
        open: () => isOpen.value,
        placement: () => props.placement,
        matchWidth: () => false,
        gap,
        lift: () => theme.value.space[2]!,
        onAnchorHidden: () => close('hidden'),
      })
      layerRoot = popup.root
      expose({ open: () => setOpen(true), close: () => close('close') })
      return () => render([...(slots.default?.() ?? []), h(popup.Portal, { root: popup.root }, () => [panel(slotProps)])])
    }

    // At a 3D object: a root of its own beside the object's bounding box, facing the viewer.
    const order = () => (layer?.value ?? 0) + 1
    const root = markRaw(new Container({ ...ROOT_DEFAULTS, flexDirection: 'column', renderOrder: order(), pointerEventsOrder: order(), display: 'none' } as never))
    root.name = typeof attrs.name === 'string' ? `${attrs.name}-popup` : 'popover-popup'
    layerRoot = root
    if (presses) onBeforeUnmount(presses.addRoot(root))
    let lastKey = ''
    const place = (delta: number) => {
      const target = props.target
      if (!isOpen.value || !target || !view) {
        if (lastKey !== 'hidden') root.setProperties({ display: 'none' } as never)
        lastKey = 'hidden'
        root.update(delta)
        return
      }
      if (!target.parent) {
        close('hidden')
        return
      }
      let scene: Object3D = target
      while (scene.parent) scene = scene.parent
      if (root.parent !== scene) scene.add(root)
      box.setFromObject(target)
      box.getCenter(center)
      box.getSize(size)
      view.headPosition(head)
      // Right of the object as seen by the viewer, level.
      side.subVectors(head, center).setY(0)
      if (side.lengthSq() < 1e-6) side.set(0, 0, 1)
      side.normalize()
      const yaw = Math.atan2(side.x, side.z)
      side.crossVectors(up, side).normalize()
      const placement = props.placement
      const distance = Math.max(0.3, head.distanceTo(center))
      const pixelSize = pixelSizeAt(distance)
      const space = gap() * pixelSize
      at.copy(center)
      if (placement === 'top') at.y = box.max.y + space
      else if (placement === 'bottom') at.y = box.min.y - space
      else {
        const half = (Math.abs(size.x * side.x) + Math.abs(size.z * side.z)) / 2
        at.addScaledVector(side, (placement === 'right' ? 1 : -1) * (half + space))
      }
      // Re-layout only when the look changes, not every frame (pixel size in 5 % steps).
      const key = `${placement}|${Math.round(Math.log(pixelSize) * 20)}|${order()}`
      if (key !== lastKey) {
        root.setProperties({
          display: 'flex',
          pixelSize,
          renderOrder: order(),
          pointerEventsOrder: order(),
          anchorX: placement === 'left' ? 'right' : placement === 'right' ? 'left' : 'center',
          anchorY: placement === 'top' ? 'bottom' : placement === 'bottom' ? 'top' : 'center',
        } as never)
        lastKey = key
      }
      if (root.parent) root.parent.worldToLocal(at)
      root.position.copy(at)
      root.rotation.set(0, yaw, 0)
      root.update(delta)
    }
    if (frames) onBeforeUnmount(frames.add(place))
    onBeforeUnmount(() => {
      root.parent?.remove(root)
      root.dispose()
    })
    expose({ open: () => setOpen(true), close: () => close('close') })
    const Portal = defineComponent({
      name: 'XrPopoverPortal',
      setup(_, { slots: inner }) {
        provide(UIKIT_PARENT, root)
        provide(RENDER_LAYER, computed(order))
        return () => h(Fragment, null, inner.default?.())
      },
    })
    return () => h(Portal, null, () => [panel(slotProps)])
  },
})
