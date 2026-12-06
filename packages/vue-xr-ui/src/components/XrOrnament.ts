import { computed, defineComponent, Fragment, h, inject, markRaw, onBeforeUnmount, provide, watch, type PropType } from 'vue'
import { Container, type Component as UikitComponent } from '@pmndrs/uikit'
import { Matrix4, Vector3 } from 'three'
import { useXrTheme } from '../composables/useXrTheme'
import { FRAME_HUB, PRESS_HUB, RENDER_LAYER, SURFACE_HOST, UIKIT_PARENT, WINDOW_BOTTOM_ROOM } from '../runtime/context'
import { ROOT_DEFAULTS } from '../runtime/node'
import { layoutRootOf } from '../runtime/popup'
import { space, type SpaceValue } from '../runtime/layout'
import { resolveEffects } from '../runtime/effects'
import { useComponentStyle } from '../runtime/style'

const placement = new Matrix4()
const point = new Vector3()
const axis = new Vector3()

type Edge = 'top' | 'bottom' | 'left' | 'right' | 'leading' | 'trailing'

/**
 * Controls attached to an edge of the window or root panel it is placed
 * in, floating a little in front of it: a toolbar under a player, tabs
 * down the side of a browser. Like visionOS ornaments and Android XR
 * orbiters: it moves with the window while it is carried, and does not
 * scroll with the window's content.
 *
 * ```vue
 * <XrWindow :width="520">
 *   <XrText>Now playing</XrText>
 *   <XrOrnament edge="bottom">
 *     <XrButton :icon="SkipBack" variant="ghost" />
 *     <XrButton :icon="Play" />
 *     <XrButton :icon="SkipForward" variant="ghost" />
 *   </XrOrnament>
 * </XrWindow>
 * ```
 *
 * Place it anywhere in the window's template; it is a layout root of its
 * own, drawn as a raised capsule. It hides with the window (a closed
 * dialog, a hidden tab is not a host: put it in the window or root panel).
 */
export const XrOrnament = defineComponent({
  name: 'XrOrnament',
  inheritAttrs: false,
  props: {
    /** Which edge it sits on. `leading` and `trailing` are left and right in a left-to-right layout. */
    edge: { type: String as PropType<Edge>, default: 'bottom' },
    /** Where along that edge: `start` (left or top), `center` or `end`. */
    align: { type: String as PropType<'start' | 'center' | 'end'>, default: 'center' },
    /** Space between the edge and the ornament, in dmm. Negative overlaps the edge (half its height: an ornament straddling it). */
    offset: { type: Number, default: 12 },
    /** How far it floats in front of the window, in dmm. */
    depth: { type: Number, default: 24 },
    /** Children side by side (`row`, default on the top and bottom edges) or stacked (`column`, default on the sides). */
    direction: String as PropType<'row' | 'column'>,
    /** Space between children: a spacing step, or `"12px"`. */
    gap: { type: [Number, String] as PropType<SpaceValue>, default: 2 },
    /** Space inside the capsule: a spacing step, or `"12px"`. */
    padding: { type: [Number, String] as PropType<SpaceValue>, default: 2 },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties for the capsule, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  setup(props, { slots, attrs }) {
    const styled = useComponentStyle('XrOrnament', props)
    const theme = useXrTheme()
    const parent = inject(UIKIT_PARENT, undefined)
    if (!parent) throw new Error('[vue-xr-ui] <XrOrnament> must be placed inside an <XrWindow> or a root <XrPanel>.')
    const surfaceHost = inject(SURFACE_HOST, undefined)
    // In a window, a bottom ornament takes the place of the handle, which moves down under it.
    const windowRoom = inject(WINDOW_BOTTOM_ROOM, undefined)
    const owner = {}
    onBeforeUnmount(() => windowRoom?.remove(owner))
    const frames = inject(FRAME_HUB, undefined)
    const presses = inject(PRESS_HUB, undefined)
    const layer = inject(RENDER_LAYER, undefined)
    const order = () => (layer?.value ?? 0) + 1
    const side = () => (props.edge === 'leading' ? 'left' : props.edge === 'trailing' ? 'right' : props.edge)

    const properties = () => {
      const t = theme.value
      const s = side()
      const vertical = s === 'top' || s === 'bottom'
      const along = props.align === 'start' ? 'start' : props.align === 'end' ? 'end' : 'center'
      return resolveEffects(
        {
          ...ROOT_DEFAULTS,
          flexDirection: props.direction ?? (vertical ? 'row' : 'column'),
          alignItems: 'center',
          gap: space(t, props.gap),
          padding: space(t, props.padding),
          borderRadius: t.radius.full,
          borderWidth: 1,
          borderColor: t.colors.border,
          backgroundColor: t.colors.surfaceRaised,
          color: t.colors.text,
          fontSize: t.typography.body.fontSize,
          renderOrder: order(),
          pointerEventsOrder: order(),
          anchorX: vertical ? (along === 'start' ? 'left' : along === 'end' ? 'right' : 'center') : s === 'left' ? 'right' : 'left',
          anchorY: vertical ? (s === 'top' ? 'bottom' : 'top') : along === 'start' ? 'top' : along === 'end' ? 'bottom' : 'center',
          ...styled.ui,
        },
        true,
      )
    }
    const root = markRaw(new Container({ ...properties(), display: 'none' } as never))
    let shown = false
    watch(properties, (next) => root.resetProperties({ ...next, display: shown ? 'flex' : 'none' } as never))
    watch(
      () => attrs.name,
      (name) => (root.name = typeof name === 'string' ? name : 'ornament'),
      { immediate: true },
    )

    /** The window's body panel, or the root panel the ornament is in. */
    const hostPanel = (): UikitComponent => {
      const base = layoutRootOf(parent)
      if (surfaceHost !== base) return base
      let node = parent
      while (node.parentContainer.value && node.parentContainer.value !== base) node = node.parentContainer.value
      return node
    }

    let lastPixelSize = 0
    const place = (delta: number) => {
      const host = hostPanel()
      const base = layoutRootOf(host)
      const panel = host.globalPanelMatrix.value
      const visible = host.isVisible.value && base.parent != null && panel != null
      if (visible !== shown) {
        shown = visible
        root.setProperties({ display: visible ? 'flex' : 'none' } as never)
      }
      if (!visible) {
        root.update(delta)
        return
      }
      if (root.parent !== base.parent) base.parent!.add(root)
      if (windowRoom) {
        const height = root.size.value?.[1]
        if (side() === 'bottom' && height != null) windowRoom.set(owner, Math.max(0, height + props.offset))
        else windowRoom.remove(owner)
      }
      const pixelSize = (base.properties.value as { pixelSize?: number }).pixelSize ?? 0.01
      if (pixelSize !== lastPixelSize) {
        root.setProperties({ pixelSize } as never)
        lastPixelSize = pixelSize
      }
      const s = side()
      const along = props.align === 'start' ? -0.5 : props.align === 'end' ? 0.5 : 0
      if (s === 'top' || s === 'bottom') point.set(along, s === 'top' ? 0.5 : -0.5, 0)
      else point.set(s === 'left' ? -0.5 : 0.5, -along, 0)
      // The host panel's edge in the base root's parent space (see usePopupLayer).
      placement.compose(base.position, base.quaternion, base.scale).multiply(panel!)
      point.applyMatrix4(placement)
      const unit = pixelSize * base.scale.x
      axis.set(s === 'left' ? -1 : s === 'right' ? 1 : 0, s === 'top' ? 1 : s === 'bottom' ? -1 : 0, 0).applyQuaternion(base.quaternion)
      point.addScaledVector(axis, props.offset * unit)
      axis.set(0, 0, 1).applyQuaternion(base.quaternion)
      point.addScaledVector(axis, props.depth * unit)
      root.position.copy(point)
      root.quaternion.copy(base.quaternion)
      root.scale.copy(base.scale)
      root.update(delta)
    }
    if (frames) onBeforeUnmount(frames.add(place))
    if (presses) onBeforeUnmount(presses.addRoot(root))
    onBeforeUnmount(() => {
      root.parent?.remove(root)
      root.dispose()
    })

    const Portal = defineComponent({
      name: 'XrOrnamentPortal',
      setup(_, { slots: inner }) {
        provide(UIKIT_PARENT, root)
        provide(RENDER_LAYER, computed(order))
        return () => h(Fragment, null, inner.default?.())
      },
    })
    return () => h(Portal, null, () => slots.default?.())
  },
})
