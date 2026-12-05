import { defineComponent, inject, markRaw, onBeforeUnmount, ref, watch, type PropType } from 'vue'
import { Container, Text } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useChildNode, useUikitNode } from '../runtime/node'
import { RENDER_LAYER } from '../runtime/context'
import { partsProp } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'

/**
 * Shows a short hint over (or under) whatever it wraps while a pointer
 * hovers it: a ray, a fingertip close to it, or the mouse.
 *
 * ```vue
 * <XrTooltip text="Switch light / dark"><XrButton>Theme</XrButton></XrTooltip>
 * ```
 */
export const XrTooltip = defineComponent({
  name: 'XrTooltip',
  inheritAttrs: false,
  props: {
    /** The hint. Short: one line, no wrapping. */
    text: { type: String, required: true },
    /** Show it above (`top`) or below (`bottom`) what it wraps. */
    placement: { type: String as PropType<'top' | 'bottom'>, default: 'top' },
    /** Hover time (ms) before it shows, so sweeping a ray across UI does not flash hints. */
    delay: { type: Number, default: 400 },
    /** Never show it (and hide it if shown). */
    disabled: Boolean,
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part, merged after the defaults: `bubble`, `label` (its text). */
    parts: partsProp<'bubble' | 'label'>(),
  },
  setup(props, { slots }) {
    const styled = useComponentStyle('XrTooltip', props)
    const theme = useXrTheme()
    const visible = ref(false)
    // Several pointers can hover at once (two controllers); show while any does.
    const hovering = new Set<number>()
    let timer: ReturnType<typeof setTimeout> | undefined
    const clear = () => {
      if (timer) clearTimeout(timer)
      timer = undefined
    }
    onBeforeUnmount(clear)

    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => ({
        flexDirection: 'column',
        // Also centres the hint, which is positioned absolutely.
        alignItems: 'center',
        onPointerEnter: (e: { pointerId?: number }) => {
          if (e.pointerId == null || props.disabled) return
          hovering.add(e.pointerId)
          if (!visible.value && !timer) timer = setTimeout(() => ((timer = undefined), (visible.value = hovering.size > 0)), props.delay)
        },
        onPointerLeave: (e: { pointerId?: number }) => {
          if (e.pointerId != null) hovering.delete(e.pointerId)
          if (hovering.size === 0) {
            clear()
            visible.value = false
          }
        },
        ...styled.ui,
      }),
    )
    watch(
      () => props.disabled,
      (d) => d && ((visible.value = false), clear()),
    )

    const layer = inject(RENDER_LAYER, undefined)
    const bubble = useChildNode(node, () => {
      const t = theme.value
      const gap = t.space[2]!
      return {
        positionType: 'absolute',
        ...(props.placement === 'top' ? { positionBottom: '100%', marginBottom: gap } : { positionTop: '100%', marginTop: gap }),
        display: visible.value ? 'flex' : 'none',
        paddingX: t.space[3],
        paddingY: t.space[2],
        borderRadius: t.radius.sm,
        backgroundColor: t.colors.text,
        color: t.colors.surface,
        ...styled.parts.bubble,
        // Drawn after its neighbours (text included) and a little in front
        // of them, like XrSelect's list. Not zIndex: that also pulls hit
        // tests 1 cm per step towards the pointer. Never a pointer target.
        renderOrder: (layer?.value ?? 0) + 1,
        transformTranslateZ: gap,
        pointerEvents: 'none',
      }
    })
    bubble.name = 'tooltip'
    const label = markRaw(new Text({ text: props.text } as never))
    bubble.add(label)
    watch(
      () => [props.text, theme.value, styled.parts.label] as const,
      ([text, t, ui]) =>
        label.resetProperties({
          text,
          fontSize: t.typography.caption.fontSize,
          lineHeight: t.typography.caption.lineHeight,
          fontWeight: 'medium',
          wordBreak: 'keep-all',
          ...ui,
        } as never),
      { immediate: true },
    )
    onBeforeUnmount(() => label.dispose())

    return () => render(slots.default?.())
  },
})
