import { defineComponent, h, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { slotText, useUikitNode } from '../runtime/node'
import { usePress, type ControlPointerEvent } from '../runtime/press'
import { KEYBOARD_EVENT, useFocusable } from '../runtime/focus'
import { space, type SpaceValue } from '../runtime/layout'
import { partsProp } from '../runtime/parts'
import { XrText } from './XrText'
import { useComponentStyle } from '../runtime/style'

/**
 * A vertical list that scrolls when its items do not fit in `maxHeight`.
 * Scroll by dragging it: with a controller or hand ray, a fingertip, or the
 * mouse (wheel too). Put `<XrListItem>`s inside.
 */
export const XrList = defineComponent({
  name: 'XrList',
  inheritAttrs: false,
  props: {
    /** Height (dmm) above which the list scrolls. */
    maxHeight: { type: Number, default: 240 },
    /** Space between items: a spacing step, or `"12px"`. */
    gap: { type: [Number, String] as PropType<SpaceValue>, default: 1 },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  setup(props, { slots }) {
    const styled = useComponentStyle('XrList', props)
    const theme = useXrTheme()
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          flexDirection: 'column',
          alignSelf: 'stretch',
          flexShrink: 0,
          gap: space(t, props.gap),
          maxHeight: props.maxHeight,
          overflow: 'scroll',
          scrollbarWidth: 6,
          scrollbarColor: t.colors.textMuted,
          scrollbarOpacity: 0.5,
          scrollbarBorderRadius: 3,
          ...styled.ui,
        }
      },
    )
    return () => render(slots.default?.())
  },
})

/**
 * A row in an XrList: a label, an optional description, and a selected
 * state. Emits `click` when tapped, not when the list is dragged from it.
 */
export const XrListItem = defineComponent({
  name: 'XrListItem',
  inheritAttrs: false,
  props: {
    /** The main text. The default slot replaces label and description. */
    label: String,
    /** A second, muted line under the label. */
    description: String,
    /** Highlighted as the current one. */
    selected: Boolean,
    /** Greyed out; it does not react. */
    disabled: Boolean,
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part, merged after the defaults: `label`, `description`. */
    parts: partsProp<'label' | 'description'>(),
  },
  emits: {
    /** Tapped, with any input. Not emitted when the list is dragged from it. */
    click: (_event: ControlPointerEvent) => true,
  },
  setup(props, { slots, emit }) {
    const styled = useComponentStyle('XrListItem', props)
    const theme = useXrTheme()
    // 1 cm of travel turns a tap into a scroll.
    const press = usePress({ disabled: () => props.disabled, cancelAfter: 0.01, onPress: (e) => emit('click', e) })
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        const c = t.colors
        return {
          flexDirection: 'column',
          justifyContent: 'center',
          flexShrink: 0,
          minHeight: t.interaction.minTarget,
          paddingX: t.space[4],
          paddingY: t.space[2],
          gap: t.space[1],
          borderRadius: t.radius.md,
          backgroundColor: props.selected ? c.secondary : 'rgba(0,0,0,0)',
          color: props.disabled ? c.onDisabled : c.text,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          ...(props.disabled
            ? {}
            : {
                hover: { backgroundColor: props.selected ? c.secondaryHover : c.ghostHover },
                active: { backgroundColor: c.ghostActive },
              }),
          ...press,
          ...styled.ui,
        }
      },
    )
    useFocusable(node, {
      disabled: () => props.disabled,
      activate: () => emit('click', KEYBOARD_EVENT),
      radius: () => theme.value.radius.md,
      inside: true,
    })
    return () => {
      const label = props.label ?? slotText(slots)
      const children =
        label != null
          ? [
              h(XrText, { variant: 'label', text: label, ui: styled.parts.label }),
              ...(props.description ? [h(XrText, { variant: 'caption', muted: true, text: props.description, ui: styled.parts.description })] : []),
            ]
          : slots.default?.()
      return render(children)
    }
  },
})
