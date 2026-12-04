import { defineComponent, h, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useUikitNode } from '../runtime/node'
import { usePress } from '../runtime/press'
import { XrText } from './XrText'

/** One tab of an XrTabs. A plain string is both its label and its value. */
export interface XrTabOption {
  /** Text on the tab. */
  label: string
  /** Written to `v-model` when chosen; unique within the options. */
  value: string
  /** Shown greyed out; cannot be chosen. */
  disabled?: boolean
}

const normalize = (option: string | XrTabOption): XrTabOption =>
  typeof option === 'string' ? { label: option, value: option } : option

let warnedTabs = false

/**
 * A row of tabs (a segmented control): `<XrTabs v-model="tab" :options="['Controls', 'List']" />`.
 *
 * It only switches the value; show the matching content yourself
 * (`<XrBox v-if="tab === 'List'">`). Each tab is a full-size target.
 */
export const XrTabs = defineComponent({
  name: 'XrTabs',
  inheritAttrs: false,
  props: {
    /** The active tab's value (`v-model`). */
    modelValue: String,
    /** The tabs: strings, or `{ label, value, disabled? }`. */
    options: { type: Array as PropType<ReadonlyArray<string | XrTabOption>>, default: () => [] },
    /** @deprecated Since 0.4: use `options`. Removed in 1.0. */
    tabs: Array as PropType<ReadonlyArray<string | XrTabOption>>,
    /** Greys out every tab; none can be chosen. */
    disabled: Boolean,
    /** Stretch to the parent's width, tabs sharing it equally. */
    block: Boolean,
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
  },
  emits: {
    /** A tab was chosen (`v-model`). */
    'update:modelValue': (_value: string) => true,
    /** A tab other than the active one was chosen: its value and option. */
    change: (_value: string, _option: XrTabOption) => true,
  },
  setup(props, { emit }) {
    const theme = useXrTheme()
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          flexDirection: 'row',
          gap: t.space[1],
          padding: t.space[1],
          borderRadius: t.radius.full,
          backgroundColor: t.colors.surfaceSunken,
          borderWidth: 1,
          borderColor: t.colors.border,
          ...(props.block ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }),
          ...props.ui,
        }
      },
    )
    const select = (option: XrTabOption) => {
      if (option.value === props.modelValue) return
      emit('update:modelValue', option.value)
      emit('change', option.value, option)
    }
    const options = () => {
      if (props.tabs && !warnedTabs) {
        warnedTabs = true
        console.warn('[vue-xr-ui] <XrTabs :tabs> is now :options (since 0.4); :tabs goes away in 1.0.')
      }
      return (props.tabs && props.options.length === 0 ? props.tabs : props.options).map(normalize)
    }
    return () =>
      render(
        options().map((option) => {
          return h(XrTab, {
            key: option.value,
            label: option.label,
            selected: option.value === props.modelValue,
            disabled: props.disabled || !!option.disabled,
            grow: props.block,
            onSelect: () => select(option),
          })
        }),
      )
  },
})

const XrTab = defineComponent({
  name: 'XrTab',
  props: {
    label: { type: String, required: true },
    selected: Boolean,
    disabled: Boolean,
    grow: Boolean,
    onSelect: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const theme = useXrTheme()
    const press = usePress({ disabled: () => props.disabled, onPress: () => props.onSelect() })
    const { render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        const c = t.colors
        return {
          height: t.interaction.minTarget - t.space[1]! * 2,
          minWidth: t.interaction.minTarget,
          paddingX: t.space[4],
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: t.radius.full,
          ...(props.grow ? { flexGrow: 1, flexBasis: 0 } : {}),
          backgroundColor: props.selected ? (props.disabled ? c.disabled : c.primary) : 'rgba(0,0,0,0)',
          color: props.disabled ? c.onDisabled : props.selected ? c.onPrimary : c.text,
          cursor: props.disabled ? 'not-allowed' : 'pointer',
          ...(props.disabled || props.selected
            ? {}
            : {
                hover: { backgroundColor: c.ghostHover },
                active: { backgroundColor: c.ghostActive, transformTranslateZ: -t.interaction.pressDepth },
              }),
          ...press,
        }
      },
    )
    return () => render([h(XrText, { variant: 'label', text: props.label })])
  },
})
