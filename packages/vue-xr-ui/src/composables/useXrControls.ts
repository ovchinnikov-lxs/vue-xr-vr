import { computed, inject, onBeforeUnmount, ref, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import type { Object3D } from 'three'
import { PRESS_HUB, type ScenePointerEvent } from '../runtime/context'
import { KEYBOARD_EVENT, useFocusableTarget } from '../runtime/focus'
import type { XrAccessibleInfo } from '../runtime/a11y'
import { fractionAlong, usePress, type ControlPointerEvent } from '../runtime/press'

/**
 * What the headless composables attach to: a template ref to an `<XrBox>`
 * (or anything exposing its uikit `node`).
 */
export type XrTarget = Readonly<Ref<unknown>>

/** Pointer handlers to spread into the target's `ui`: down, move, up and cancel. */
export type XrPressHandlers = ReturnType<typeof usePress>

/** A value, a ref or a getter. */
type Get<T> = MaybeRefOrGetter<T>
const read = toValue
const targetNode = (target: XrTarget | undefined): UikitComponent | undefined =>
  (target?.value as { node?: UikitComponent } | null | undefined)?.node ?? undefined
const nodeOf = (target: XrTarget | undefined) => () => targetNode(target)

/** Focus options shared by the headless composables. */
export interface XrFocusOptions {
  /** Corner radius (dmm) for the focus ring. */
  radius?: Get<number>
  /** `false`: draw no ring; show `focused` yourself. */
  ring?: boolean
  /** Draw the ring just inside the edge: for a box with `overflow: hidden`, which clips anything outside. */
  ringInside?: boolean
  /** The name screen readers read for it. Left out: the text inside the target. */
  label?: Get<string>
}

/**
 * Press handling as the built-in controls do it, for a control of your own.
 * A press is a down then an up from the same pointer, however long it is
 * held (mouse, ray, pinch, fingertip poke); the pointer is captured on down.
 * Spread the result into the `ui` of the element that takes the press.
 *
 * ```ts
 * const press = useXrPress({ onPress: () => count.value++ })
 * // <XrBox :ui="{ ...press, backgroundColor: '#333' }">
 * ```
 */
export function useXrPress(options: {
  /** While true, presses do nothing. */
  disabled?: Get<boolean>
  /** Cancels the press once the pointer travels this far (metres) along the surface: a drag in a scrolling list. */
  cancelAfter?: number
  /** A pointer went down on it. */
  onDown?: (event: ControlPointerEvent) => void
  /** A pointer that went down here moved. */
  onMove?: (event: ControlPointerEvent) => void
  /** Pressed: down then up, not disabled, not cancelled. */
  onPress?: (event: ControlPointerEvent) => void
  /** The pointer went up (before `onPress`), disabled or not. */
  onRelease?: (event: ControlPointerEvent) => void
  /** The press ended without a release. */
  onCancel?: () => void
}): XrPressHandlers {
  return usePress({ ...options, disabled: () => read(options.disabled ?? false) })
}

/**
 * Makes `target` reachable with Tab and draws the focus ring around it, as
 * on the built-in controls. Enter and Space call `activate`, arrows `arrow`.
 */
export function useXrFocusable(
  target: XrTarget,
  options: XrFocusOptions & {
    /** Skipped by Tab while true. */
    disabled?: Get<boolean>
    /** Enter or Space on it. */
    activate?: () => void
    /** An arrow key on it; return whether it used the key. */
    arrow?: (key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown') => boolean
    /** Role and state for screen readers (`{ role: 'switch', checked: on.value }`). Defaults to a button. */
    accessible?: () => XrAccessibleInfo
  } = {},
): {
  /** Keyboard focus is on it and the ring shows (after keyboard navigation). */
  focused: ComputedRef<boolean>
} {
  const { focused } = useFocusableTarget(nodeOf(target), {
    disabled: () => read(options.disabled ?? false),
    activate: options.activate,
    arrow: options.arrow,
    describe: () => {
      const info = options.accessible?.() ?? { role: 'button' as const }
      const label = options.label == null ? undefined : read(options.label)
      return label ? { ...info, label } : info
    },
    radius: options.radius == null ? undefined : () => read(options.radius!),
    ring: options.ring,
    inside: options.ringInside,
  })
  return { focused }
}

/**
 * A checkbox with your own look: state and input, no visuals.
 *
 * ```vue
 * <script setup lang="ts">
 * const agree = ref(false)
 * const box = useTemplateRef('box')
 * const checkbox = useXrCheckbox({ target: box, modelValue: agree, onUpdate: (v) => (agree.value = v) })
 * </script>
 * <template>
 *   <XrBox ref="box" :ui="{ ...checkbox.handlers, backgroundColor: checkbox.checked.value ? '#0a0' : '#333' }" />
 * </template>
 * ```
 */
export function useXrCheckbox(
  options: XrFocusOptions & {
    /** The element that takes presses and keyboard focus. */
    target?: XrTarget
    /** Checked or not. */
    modelValue: Get<boolean>
    /** Shows "some selected"; a press then checks it. */
    indeterminate?: Get<boolean>
    disabled?: Get<boolean>
    /** The new state after a press (or Enter/Space). */
    onUpdate: (value: boolean, event: ControlPointerEvent) => void
  },
) {
  const checked = computed(() => read(options.modelValue))
  const indeterminate = computed(() => read(options.indeterminate ?? false))
  const disabled = () => read(options.disabled ?? false)
  const toggle = (event: ControlPointerEvent = KEYBOARD_EVENT) => {
    if (disabled()) return
    options.onUpdate(indeterminate.value ? true : !checked.value, event)
  }
  const handlers = usePress({ disabled, onPress: toggle })
  const { focused } = options.target
    ? useXrFocusable(options.target, {
        disabled,
        activate: () => toggle(),
        accessible: () => ({ role: 'checkbox', checked: indeterminate.value ? 'mixed' : checked.value }),
        label: options.label,
        radius: options.radius,
        ring: options.ring,
        ringInside: options.ringInside,
      })
    : { focused: computed(() => false) }
  return {
    /** Checked (`modelValue`). */
    checked,
    /** Showing a dash. */
    indeterminate,
    /** Spread into the target's `ui`. */
    handlers,
    /** Keyboard focus is on it. */
    focused,
    /** Flips it, as a press would. */
    toggle,
  }
}

/**
 * A slider with your own look: value, drag and keys, no visuals. Values map
 * across `track` (or the target when there is none).
 */
export function useXrSlider(
  options: XrFocusOptions & {
    /** The element that takes presses and keyboard focus. */
    target?: XrTarget
    /** The element values map across, from `min` at its left edge to `max` at its right. Defaults to `target`. */
    track?: XrTarget
    modelValue: Get<number>
    min?: Get<number>
    max?: Get<number>
    /** Values snap to multiples of it from `min`. */
    step?: Get<number>
    disabled?: Get<boolean>
    /** The value while dragging (and on an arrow key). */
    onUpdate: (value: number) => void
    /** The value when a drag ends on a new value (and on an arrow key). */
    onChange?: (value: number) => void
  },
) {
  const min = () => read(options.min ?? 0)
  const max = () => read(options.max ?? 100)
  const step = () => read(options.step ?? 1)
  const disabled = () => read(options.disabled ?? false)
  const dragging = ref(false)
  const live = ref<number>()
  const clamp = (v: number) => Math.min(max(), Math.max(min(), v))
  const decimals = () => (String(step()).split('.')[1] ?? '').length
  const snap = (v: number) => clamp(Number((min() + Math.round((v - min()) / step()) * step()).toFixed(decimals())))
  const value = computed(() => clamp(live.value ?? read(options.modelValue)))
  const fraction = computed(() => (max() > min() ? (value.value - min()) / (max() - min()) : 0))
  const trackNode = () => targetNode(options.track ?? options.target)

  const setFrom = (event: ControlPointerEvent) => {
    const track = trackNode()
    const f = track && fractionAlong(track, event)
    if (f == null) return
    const next = snap(min() + f * (max() - min()))
    if (next === value.value) return
    live.value = next
    options.onUpdate(next)
  }
  let startValue = 0
  const handlers = usePress({
    disabled,
    onDown: (event) => {
      startValue = read(options.modelValue)
      dragging.value = true
      setFrom(event)
    },
    onMove: setFrom,
    onRelease: (event) => {
      if (!disabled()) setFrom(event)
      dragging.value = false
      const end = live.value
      live.value = undefined
      if (end != null && end !== startValue && !disabled()) options.onChange?.(end)
    },
    // Lost (tracking lost mid-drag): drop the drag, show modelValue again.
    onCancel: () => {
      dragging.value = false
      live.value = undefined
    },
  })
  /** Moves the value by one step: 1 up, -1 down. */
  const stepBy = (direction: 1 | -1) => {
    const next = clamp(Number((read(options.modelValue) + direction * step()).toFixed(decimals())))
    if (next === read(options.modelValue)) return
    options.onUpdate(next)
    options.onChange?.(next)
  }
  const { focused } = options.target
    ? useXrFocusable(options.target, {
        disabled,
        arrow: (key) => (stepBy(key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1), true),
        accessible: () => ({ role: 'slider', value: value.value, min: min(), max: max() }),
        label: options.label,
        radius: options.radius,
        ring: options.ring,
        ringInside: options.ringInside,
      })
    : { focused: computed(() => false) }
  return {
    /** The value shown: follows the pointer while dragging, even without `v-model`. */
    value,
    /** Where the value is between `min` and `max`, 0 to 1: the thumb's place. */
    fraction,
    /** A pointer is holding it. */
    dragging,
    /** Spread into the target's `ui`. */
    handlers,
    focused,
    stepBy,
  }
}

/** One choice of `useXrSelect`. */
export interface XrSelectChoice<V = string | number> {
  label: string
  value: V
  disabled?: boolean
}

/**
 * A select with your own look: open state, the chosen option, choosing,
 * closing on a press outside or Escape, keys. You render the trigger and the
 * list (inline, or in a dialog); spread `triggerHandlers` into the trigger's
 * `ui` and `optionHandlers(option)` into each option's.
 */
export function useXrSelect<V extends string | number>(
  options: XrFocusOptions & {
    /** The trigger: takes presses and keyboard focus. */
    target?: XrTarget
    /** Elements that count as inside (the list), so a press on them does not close it. */
    inside?: ReadonlyArray<XrTarget>
    modelValue: Get<V | undefined>
    options: Get<ReadonlyArray<XrSelectChoice<V>>>
    disabled?: Get<boolean>
    /** An option was chosen. */
    onUpdate: (value: V, option: XrSelectChoice<V>) => void
  },
) {
  const presses = inject(PRESS_HUB, undefined)
  const disabled = () => read(options.disabled ?? false)
  const open = ref(false)
  const choices = computed(() => read(options.options))
  const selected = computed(() => choices.value.find((o) => o.value === read(options.modelValue)))

  let stop: (() => void) | undefined
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.stopImmediatePropagation()
    setOpen(false)
  }
  const insideNodes = () => [options.target, ...(options.inside ?? [])].map(targetNode).filter((n): n is UikitComponent => n != null)
  // As XrSelect: a sphere pointer's press on empty space is no press outside.
  const onSceneDown = (event: ScenePointerEvent) => {
    if (event.details?.type === 'sphere' && (event.object as { isVoidObject?: boolean } | undefined)?.isVoidObject) return
    const inside = insideNodes()
    for (let o: Object3D | null | undefined = event.object; o; o = o.parent) if (inside.includes(o as UikitComponent)) return
    setOpen(false)
  }
  const setOpen = (next: boolean) => {
    if (next === open.value || (next && disabled())) return
    open.value = next
    stop?.()
    stop = undefined
    if (!next) return
    const stopDown = presses?.onDown(onSceneDown)
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKey, true)
    stop = () => {
      stopDown?.()
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKey, true)
    }
  }
  watch(disabled, (d) => d && setOpen(false))
  onBeforeUnmount(() => stop?.())

  const choose = (option: XrSelectChoice<V>) => {
    if (option.disabled) return
    options.onUpdate(option.value, option)
    setOpen(false)
  }
  const triggerHandlers = usePress({ disabled, onPress: () => setOpen(!open.value) })
  // One handler set per option value, kept across renders: a press is a down
  // and an up on the same set.
  const optionCache = new Map<V, XrPressHandlers>()
  const optionHandlers = (option: XrSelectChoice<V>) => {
    let handlers = optionCache.get(option.value)
    if (!handlers) {
      const current = () => choices.value.find((o) => o.value === option.value)
      handlers = usePress({
        disabled: () => !!current()?.disabled,
        // A drag in a scrolling list does not choose.
        cancelAfter: 0.01,
        onPress: () => {
          const now = current()
          if (now) choose(now)
        },
      })
      optionCache.set(option.value, handlers)
    }
    return handlers
  }
  const { focused } = options.target
    ? useXrFocusable(options.target, {
        disabled,
        activate: () => setOpen(!open.value),
        accessible: () => ({ role: 'combobox', expanded: open.value, valueText: selected.value?.label }),
        label: options.label,
        arrow: (key) => {
          if (key !== 'ArrowUp' && key !== 'ArrowDown') return false
          const list = choices.value
          const direction = key === 'ArrowDown' ? 1 : -1
          const from = selected.value ? list.indexOf(selected.value) : direction > 0 ? -1 : list.length
          for (let i = from + direction; i >= 0 && i < list.length; i += direction) {
            if (list[i]!.disabled) continue
            options.onUpdate(list[i]!.value, list[i]!)
            break
          }
          return true
        },
        radius: options.radius,
        ring: options.ring,
        ringInside: options.ringInside,
      })
    : { focused: computed(() => false) }
  return {
    /** The list is open. */
    open,
    /** The chosen option, if any. */
    selected,
    /** Spread into the trigger's `ui`. */
    triggerHandlers,
    /** Pointer handlers for one option's `ui`. */
    optionHandlers,
    choose,
    setOpen,
    focused,
  }
}
