import { computed, defineComponent, h, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useUikitNode } from '../runtime/node'
import { KEYBOARD_EVENT, useFocusable, type ArrowKey } from '../runtime/focus'
import { usePress, type ControlPointerEvent } from '../runtime/press'
import { space, type SpaceValue } from '../runtime/layout'
import { partsProp, type XrParts } from '../runtime/parts'
import { XrBox } from './XrBox'
import { XrText } from './XrText'
import { useComponentStyle } from '../runtime/style'

/** What an XrRadioGroup's `v-model` holds: the chosen option's `value`. */
export type XrRadioValue = string | number

/** One choice of an XrRadioGroup. A plain string is both its label and its value. */
export interface XrRadioOption {
  /** Text next to the circle. */
  label: string
  /** Written to `v-model` when chosen; unique within the options. */
  value: XrRadioValue
  /** A second, muted line under the label. */
  description?: string
  /** Shown greyed out; cannot be chosen. */
  disabled?: boolean
}

const normalize = (option: string | XrRadioOption): XrRadioOption =>
  typeof option === 'string' ? { label: option, value: option } : option

/** Arrow keys step through a group: right and down forward, left and up back. */
const stepOf = (key: ArrowKey): 1 | -1 => (key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1)

/** Side of the circle, in dmm. */
const CIRCLE = 28

/** One row of the group: circle, label, description. Not public: the group owns the choice. */
type RadioPart = 'option' | 'circle' | 'dot' | 'label' | 'description'

const RadioOption = defineComponent({
  name: 'XrRadioOption',
  inheritAttrs: false,
  props: {
    option: { type: Object as PropType<XrRadioOption>, required: true },
    checked: Boolean,
    disabled: Boolean,
    /** Chooses the neighbouring option (arrow keys); false at either end. */
    step: Function as PropType<(direction: 1 | -1) => boolean>,
    parts: { type: Object as PropType<XrParts<RadioPart>>, default: () => ({}) },
  },
  // An array: scripts/api.mjs reads event docs from the first emits object in the file.
  emits: ['choose'],
  setup(props, { emit }) {
    const theme = useXrTheme()
    const press = usePress({ disabled: () => props.disabled, onPress: (event) => emit('choose', event) })
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.space[3],
          minHeight: t.interaction.minTarget,
          minWidth: t.interaction.minTarget,
          paddingX: t.space[1],
          paddingY: t.space[1],
          borderRadius: t.radius.md,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          ...(props.disabled ? {} : { hover: { backgroundColor: t.colors.ghostHover } }),
          ...props.parts.option,
          ...press,
        }
      },
    )
    const { moveFocus } = useFocusable(node, {
      disabled: () => props.disabled,
      activate: () => emit('choose', KEYBOARD_EVENT),
      describe: () => ({ role: 'radio', label: props.option.label, checked: props.checked }),
      // Like a native radio group: an arrow chooses the neighbouring option, and focus follows.
      arrow: (key) => {
        const direction = stepOf(key)
        const moved = props.step?.(direction) ?? false
        if (moved) moveFocus(direction)
        return moved
      },
      radius: () => theme.value.radius.md,
    })
    return () => {
      const t = theme.value
      const c = t.colors
      const circle = h(
        XrBox,
        {
          name: 'circle',
          align: 'center',
          justify: 'center',
          ui: {
            width: CIRCLE,
            height: CIRCLE,
            flexShrink: 0,
            borderRadius: t.radius.full,
            borderWidth: 2,
            borderColor: props.disabled ? c.onDisabled : props.checked ? c.primary : c.textMuted,
            backgroundColor: props.disabled ? c.disabled : c.surfaceSunken,
            ...(props.disabled ? {} : { active: { transformTranslateZ: -t.interaction.pressDepth } }),
            ...props.parts.circle,
          },
        },
        () =>
          props.checked
            ? [h(XrBox, { name: 'dot', ui: { width: 14, height: 14, borderRadius: t.radius.full, backgroundColor: props.disabled ? c.onDisabled : c.primary, ...props.parts.dot } })]
            : [],
      )
      const text = props.option.description
        ? h(XrBox, { gap: 1, ui: { flexShrink: 1 } }, () => [
            h(XrText, { variant: 'label', text: props.option.label, muted: props.disabled, ui: props.parts.label }),
            h(XrText, { variant: 'caption', text: props.option.description, muted: true, ui: props.parts.description }),
          ])
        : h(XrText, { variant: 'label', text: props.option.label, muted: props.disabled, ui: props.parts.label })
      return render([circle, text])
    }
  },
})

/**
 * A set of options of which exactly one is chosen, shown all at once (for a
 * long list, use XrSelect).
 *
 * ```vue
 * <XrRadioGroup v-model="size" :options="['Small', 'Medium', 'Large']" />
 * <XrRadioGroup v-model="plan" :options="[{ label: 'Free', value: 'free', description: '1 room' }, { label: 'Pro', value: 'pro' }]" />
 * ```
 *
 * Every row (circle and label) is a target at least `interaction.minTarget`
 * tall, and reacts to every input like XrButton.
 */
export const XrRadioGroup = defineComponent({
  name: 'XrRadioGroup',
  inheritAttrs: false,
  props: {
    /** The chosen option's value. Use with `v-model`. */
    modelValue: [String, Number] as PropType<XrRadioValue>,
    /** The choices: strings, or `{ label, value, description?, disabled? }`. */
    options: { type: Array as PropType<ReadonlyArray<string | XrRadioOption>>, default: () => [] },
    /** Stack the options (`column`) or put them side by side (`row`). */
    direction: { type: String as PropType<'column' | 'row'>, default: 'column' },
    /** Space between the options: a step on the theme's scale, or `"12px"`. */
    gap: { type: [Number, String] as PropType<SpaceValue>, default: 1 },
    /** Greys out every option; none can be chosen. */
    disabled: Boolean,
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties for the group, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part of every option, merged after the defaults: `option` (the row), `circle`, `dot`, `label`, `description`. */
    parts: partsProp<RadioPart>(),
  },
  emits: {
    /** An option was chosen (`v-model`). */
    'update:modelValue': (_value: XrRadioValue) => true,
    /** An option other than the current one was chosen. */
    change: (_value: XrRadioValue, _option: XrRadioOption) => true,
  },
  setup(props, { emit }) {
    const styled = useComponentStyle('XrRadioGroup', props)
    const theme = useXrTheme()
    const options = computed(() => props.options.map(normalize))
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => ({
        flexDirection: props.direction,
        flexWrap: props.direction === 'row' ? 'wrap' : 'no-wrap',
        gap: space(theme.value, props.gap),
        flexShrink: 0,
        ...styled.ui,
      }),
    )
    const choose = (option: XrRadioOption) => {
      if (option.value === props.modelValue) return
      emit('update:modelValue', option.value)
      emit('change', option.value, option)
    }
    /** Chooses the next enabled option after `from`; false at either end. */
    const step = (from: XrRadioOption, direction: 1 | -1) => {
      if (props.disabled) return false
      const list = options.value
      for (let i = list.indexOf(from) + direction; i >= 0 && i < list.length; i += direction) {
        if (list[i]!.disabled) continue
        choose(list[i]!)
        return true
      }
      return false
    }
    return () =>
      render(
        options.value.map((option) =>
          h(RadioOption, {
            key: `${typeof option.value}:${option.value}`,
            option,
            checked: option.value === props.modelValue,
            disabled: props.disabled || option.disabled,
            onChoose: () => choose(option),
            step: (direction: 1 | -1) => step(option, direction),
            parts: styled.parts,
          }),
        ),
      )
  },
})
