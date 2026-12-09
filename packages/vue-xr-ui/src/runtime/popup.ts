import { Fragment, computed, defineComponent, h, inject, markRaw, onBeforeUnmount, provide, type PropType } from 'vue'
import { Container, type Component as UikitComponent } from '@pmndrs/uikit'
import { Matrix4, Vector3 } from 'three'
import { FRAME_HUB, PRESS_HUB, RENDER_LAYER, UIKIT_PARENT } from './context'
import { ROOT_DEFAULTS } from './node'

export type PopupPlacement = 'top' | 'bottom' | 'left' | 'right'

const placement = new Matrix4()
const corner = new Vector3()
const normal = new Vector3()

/** The layout root a component is in: the top of its uikit parent chain. */
export function layoutRootOf(component: UikitComponent): UikitComponent {
  let node = component
  while (node.parentContainer.value) node = node.parentContainer.value
  return node
}

/**
 * A layout root of its own for a popup (XrSelect's list), kept glued under
 * or over `anchor` every frame. Being a separate root, it is not clipped by
 * a scrolling or `overflow: hidden` ancestor of the anchor, the way a child
 * would be.
 *
 * It is drawn after the UI around it (`renderOrder` one above its layer,
 * see RENDER_LAYER), takes pointers first where it overlaps it (same
 * `pointerEventsOrder`), and sits `lift` dmm towards
 * the viewer. Render the popup's content inside `<Portal>`.
 */
export function usePopupLayer(
  anchor: UikitComponent | (() => UikitComponent | undefined),
  options: {
    open: () => boolean
    /** Which side of the anchor it opens on. */
    placement: () => PopupPlacement
    /** Above or below: as wide as the anchor (a select's list), else its own width, centred. Default true. */
    matchWidth?: () => boolean
    gap: () => number
    lift: () => number
    /** The anchor stopped being shown while open (scrolled out, its dialog or tab hidden). */
    onAnchorHidden?: () => void
    /** The root's name; default `<anchor name>-popup`. */
    name?: () => string | undefined
    /** Raw uikit properties for the root, under its own placement. */
    ui?: () => Record<string, unknown>
  },
) {
  const anchorOf = typeof anchor === 'function' ? anchor : () => anchor
  const frames = inject(FRAME_HUB, undefined)
  const presses = inject(PRESS_HUB, undefined)
  // Inside a dialog, above the dialog's own layer.
  const layer = inject(RENDER_LAYER, undefined)
  const order = () => (layer?.value ?? 0) + 1
  const root = markRaw(
    new Container({ ...ROOT_DEFAULTS, flexDirection: 'column', renderOrder: order(), pointerEventsOrder: order(), display: 'none' } as never),
  )
  let shown = false
  let lastKey = ''

  const follow = (delta: number) => {
    const anchor = anchorOf()
    let open = options.open()
    if (!anchor) {
      // A template ref before mount, or its element went away.
      if (shown) root.setProperties({ display: 'none' } as never)
      shown = false
      root.update(delta)
      return
    }
    const base = layoutRootOf(anchor)
    const size = anchor.size.value
    const panel = anchor.globalPanelMatrix.value
    const parent = base.parent
    if (open && (!anchor.isVisible.value || anchor.isClipped.value)) {
      options.onAnchorHidden?.()
      open = false
    }
    if (!open || !size || !panel || !parent) {
      if (shown) root.setProperties({ display: 'none' } as never)
      shown = false
      root.update(delta)
      return
    }
    if (!shown) {
      // Findable like the anchor: `scene.getObjectByName('<name>-popup')`.
      root.name = options.name?.() ?? (anchor.name ? `${anchor.name}-popup` : 'popup')
    }
    if (root.parent !== parent) parent.add(root)
    const side = options.placement()
    const vertical = side === 'top' || side === 'bottom'
    const match = vertical && (options.matchWidth?.() ?? true)
    const pixelSize = (base.properties.value as { pixelSize?: number }).pixelSize ?? 0.01
    const gap = options.gap()
    // Only touch uikit properties when they change: a reset re-runs layout.
    const nowOrder = order()
    const ui = options.ui?.()
    const key = `${side}|${match}|${match ? size[0] : 0}|${pixelSize}|${gap}|${nowOrder}|${ui ? JSON.stringify(ui) : ''}`
    if (!shown || key !== lastKey) {
      // A reset, not a merge: a key dropped from `ui` goes away.
      root.resetProperties({
        ...ROOT_DEFAULTS,
        flexDirection: 'column',
        ...ui,
        display: 'flex',
        renderOrder: nowOrder,
        pointerEventsOrder: nowOrder,
        width: match ? size[0] : 'auto',
        pixelSize,
        anchorX: side === 'left' ? 'right' : side === 'right' ? 'left' : match ? 'left' : 'center',
        anchorY: side === 'top' ? 'bottom' : side === 'bottom' ? 'top' : 'center',
        paddingTop: side === 'bottom' ? gap : 0,
        paddingBottom: side === 'top' ? gap : 0,
        paddingLeft: side === 'right' ? gap : 0,
        paddingRight: side === 'left' ? gap : 0,
      } as never)
      shown = true
      lastKey = key
    }
    // The anchor's panel corner in the parent's space: the base root's own
    // placement (uikit keeps the panel transform out of position/rotation)
    // times the anchor's panel, which maps a unit square onto it.
    placement.compose(base.position, base.quaternion, base.scale).multiply(panel)
    if (vertical) corner.set(match ? -0.5 : 0, side === 'top' ? 0.5 : -0.5, 0)
    else corner.set(side === 'left' ? -0.5 : 0.5, 0, 0)
    corner.applyMatrix4(placement)
    normal.set(0, 0, 1).applyQuaternion(base.quaternion).multiplyScalar(options.lift() * pixelSize * base.scale.z)
    root.position.copy(corner).add(normal)
    root.quaternion.copy(base.quaternion)
    root.scale.copy(base.scale)
    root.update(delta)
  }

  if (frames) onBeforeUnmount(frames.add(follow))
  if (presses) onBeforeUnmount(presses.addRoot(root))
  onBeforeUnmount(() => {
    root.parent?.remove(root)
    root.dispose()
  })

  /** Renders its slot into the popup root instead of the anchor's tree. */
  const Portal = defineComponent({
    name: 'XrPopupPortal',
    props: { root: { type: Object as PropType<UikitComponent>, required: true } },
    setup(props, { slots }) {
      provide(UIKIT_PARENT, props.root)
      // A tooltip in the popup draws over the popup.
      provide(RENDER_LAYER, computed(order))
      return () => h(Fragment, null, slots.default?.())
    },
  })

  return { root, Portal }
}
