import { defineComponent, h, type PropType } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { usePopupLayer, type PopupPlacement } from '../runtime/popup'

// A template ref to an <XrBox> (or any component exposing its uikit `node`), or the node itself.
const nodeOf = (anchor: unknown): UikitComponent | undefined => {
  if (anchor == null) return undefined
  const node = (anchor as { node?: UikitComponent }).node
  if (node) return node
  return 'globalPanelMatrix' in (anchor as object) ? (anchor as UikitComponent) : undefined
}

/**
 * Floats its content at another element, as `<XrSelect>` floats its list:
 * the building block for a select, a menu or a picker with your own look.
 *
 * ```vue
 * <XrBox ref="trigger" :ui="select.triggerHandlers">…</XrBox>
 * <XrPopupLayer ref="list" :anchor="trigger" :open="select.open.value" @anchor-hidden="select.setOpen(false)">
 *   <XrBox v-for="o in options" :ui="select.optionHandlers(o)">…</XrBox>
 * </XrPopupLayer>
 * ```
 *
 * The content is a layout root of its own, placed every frame at the
 * anchor: drawn over the UI around it, taking pointers first where it
 * overlaps it, not clipped by a scrolling `<XrList>` or an
 * `overflow: hidden` box around the anchor, and moving with a window that
 * is carried. Put it anywhere inside the `<XrScene>`; next to the anchor
 * reads best. It opens and closes only through `open`: pair it with
 * `useXrSelect` (pass its template ref as `inside`) or your own state.
 */
export const XrPopupLayer = defineComponent({
  name: 'XrPopupLayer',
  inheritAttrs: false,
  props: {
    /** What it opens at: a template ref to an `<XrBox>` or another vue-xr-ui component. */
    anchor: Object as PropType<object | null>,
    /** Whether it shows. It hides by itself while the anchor is hidden or scrolled away, and emits `anchor-hidden`. */
    open: Boolean,
    /** Which side of the anchor it opens on: `bottom`, `top`, `left` or `right`. */
    placement: { type: String as PropType<PopupPlacement>, default: 'bottom' },
    /** Above or below: as wide as the anchor, starting at its left edge (a select's list). `false`: its own width, centred. */
    matchWidth: { type: Boolean, default: true },
    /** Space between the anchor and the content, in dmm. Defaults to the theme's spacing step 2. */
    gap: Number,
    /** How far it sits in front of the anchor's surface, towards the viewer, in dmm. Defaults to the theme's spacing step 2. */
    lift: Number,
    /** Name of the layer, for `scene.getObjectByName` and e2e. Defaults to `<anchor name>-popup`. */
    name: String,
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties for the layer's root, merged last. Its size and placement stay the layer's own. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  emits: {
    /** The anchor stopped being shown while open (scrolled out of its list, its window or tab hidden): close it. */
    'anchor-hidden': () => true,
  },
  setup(props, { slots, emit, expose }) {
    const theme = useXrTheme()
    const popup = usePopupLayer(() => nodeOf(props.anchor), {
      open: () => props.open,
      placement: () => props.placement,
      matchWidth: () => props.matchWidth,
      gap: () => props.gap ?? theme.value.space[2]!,
      lift: () => props.lift ?? theme.value.space[2]!,
      onAnchorHidden: () => emit('anchor-hidden'),
      name: () => props.name,
      ui: () => props.ui,
    })
    // `node` like an <XrBox>, so a template ref to the layer works as useXrSelect's `inside`.
    expose({ node: popup.root })
    return () => h(popup.Portal, { root: popup.root }, () => slots.default?.())
  },
})
