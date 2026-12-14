import { computed, getCurrentInstance, inject, markRaw, onBeforeUnmount, shallowRef, ref, watch, type ComputedRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import type { Object3D } from 'three'
import { Container, type Component as UikitComponent } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useChildNode } from './node'
import type { FocusScope } from './modal'
import type { XrAccessibleInfo } from './a11y'

export type ArrowKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'

/** A control that Tab can reach. */
export interface Focusable {
  readonly node: Object3D
  disabled(): boolean
  /** Enter or Space on it. */
  activate?(): void
  /** An arrow key on it; returns whether it used the key. */
  arrow?(key: ArrowKey): boolean
  /** Takes focus of its own (a text field focuses its input). */
  focus?(): void
  /** Gives it up (a text field blurs its input). */
  blur?(): void
  /** Role, name and state for screen readers (runtime/a11y.ts). Left out: a button named by its text. */
  describe?(): XrAccessibleInfo
}

/**
 * Keyboard focus of one scene: which control Tab reached, and whether to
 * show the ring. Tab order is scene order (the order controls appear in
 * the templates), skipping disabled and hidden controls and, while a
 * dialog is open, everything outside it.
 */
export interface KeyFocus {
  readonly current: ShallowRef<Focusable | undefined>
  /** The ring shows after keyboard navigation and hides on any pointer press. */
  readonly visible: Ref<boolean>
  register(focusable: Focusable): () => void
  /**
   * The controls a screen reader can reach, in Tab order: shown and not
   * behind a dialog, disabled ones included (they are read as dimmed).
   */
  controls(): Focusable[]
  /**
   * Focus the next (1) or previous (-1) control. Past either end it wraps in
   * a session or while a dialog is open; otherwise it returns false, so Tab
   * goes on to the page.
   */
  move(direction: 1 | -1): boolean
  set(focusable: Focusable | undefined): void
  /** Records that a control took focus by itself (a text field the user clicked), without focusing it again. */
  note(focusable: Focusable): void
  /** A pointer pressed `object`: Tab goes on from the control it is in, as in the DOM. */
  notePress(object: Object3D | undefined): void
  /** Gives DOM focus back to the canvas (so the browser's Tab moves on from the scene). */
  home(): void
  /** Enter, Space or an arrow for the focused control. Returns whether it used the key. */
  key(key: string): boolean
}

export const KEY_FOCUS: InjectionKey<KeyFocus> = Symbol('vue-xr-ui:key-focus')

type Signal<T> = { value: T; peek(): T }
interface Laid {
  parent: Object3D | null
  size?: Signal<[number, number] | undefined>
  relativeCenter?: Signal<[number, number] | undefined>
  borderInset?: Signal<[number, number, number, number] | undefined>
  maxScrollPosition?: Signal<[number?, number?]>
  scrollPosition?: Signal<[number, number]>
  properties?: Signal<{ overflow?: string }>
}

/** Space (dmm) left between a control scrolled into view and the container's edge. */
const SCROLL_MARGIN = 4

/**
 * Scrolls the nearest scrolling container (an XrList, a scrolling XrBox) so
 * `node` is inside it, as a browser does for a focused element. Works on
 * uikit's layout: each component's `relativeCenter` and `size` (dmm).
 */
export function scrollIntoView(node: Object3D) {
  let top = 0
  let left = 0
  let o = node as unknown as Laid
  const size = o.size?.peek()
  if (!size) return
  for (let parent = o.parent as unknown as Laid | null; parent?.size; o = parent, parent = parent.parent as unknown as Laid | null) {
    const own = o.size?.peek()
    const center = o.relativeCenter?.peek()
    const outer = parent.size.peek()
    if (!own || !center || !outer) return
    // relativeCenter is from the parent's centre, y up; turn it into the offset of the top-left corner.
    top += outer[1] / 2 - own[1] / 2 - center[1]
    left += center[0] + outer[0] / 2 - own[0] / 2
    if (parent.properties?.peek().overflow !== 'scroll' || !parent.scrollPosition) continue
    const [scrollX, scrollY] = parent.scrollPosition.peek()
    const [maxX, maxY] = parent.maxScrollPosition?.peek() ?? []
    const [bTop, bRight, bBottom, bLeft] = parent.borderInset?.peek() ?? [0, 0, 0, 0]
    const viewH = outer[1] - bTop - bBottom
    const viewW = outer[0] - bLeft - bRight
    const fit = (start: number, length: number, view: number, scroll: number, max: number | undefined) => {
      if (max == null) return scroll
      let next = scroll
      if (start - SCROLL_MARGIN < scroll) next = start - SCROLL_MARGIN
      else if (start + length + SCROLL_MARGIN > scroll + view) next = start + length + SCROLL_MARGIN - view
      return Math.min(max, Math.max(0, next))
    }
    const y = fit(top - bTop, size[1], viewH, scrollY, maxY)
    const x = fit(left - bLeft, size[0], viewW, scrollX, maxX)
    if (x !== scrollX || y !== scrollY) parent.scrollPosition.value = [x, y]
    return
  }
}

/**
 * Laid out and shown. uikit keeps `displayed` per component (false under
 * `display: none`: a closed dialog, a hidden tab); its containers' own
 * three.js `visible` says nothing, as their panels draw in the root's
 * instanced mesh. Not uikit's `isVisible`: that is also false for a row
 * scrolled out of its list, which Tab must still reach (and scroll to).
 * Other objects (a root's parent group) count by `visible`.
 */
const isShown = (node: Object3D) => {
  for (let o: Object3D | null = node; o; o = o.parent) {
    const uikit = o as { displayed?: { value: boolean }; properties?: { value: { visibility?: string } } }
    if (uikit.displayed ? !uikit.displayed.value || uikit.properties?.value.visibility === 'hidden' : !o.visible) return false
  }
  return true
}

/**
 * `focusHome` gives DOM focus back to the canvas when a control without
 * focus of its own (anything but a text field) takes key focus, so the next
 * key reaches the scene again.
 */
export function createKeyFocus(scene: Object3D, scope: FocusScope, focusHome: () => void, wrap: () => boolean): KeyFocus {
  const byNode = new Map<Object3D, Focusable>()
  const current = shallowRef<Focusable>()
  const visible = ref(false)

  const set = (next: Focusable | undefined) => {
    if (next === current.value) return
    current.value?.blur?.()
    current.value = next
    if (next?.focus) next.focus()
    else if (next) focusHome()
  }

  const order = () => {
    const out: Focusable[] = []
    scene.traverse((o) => {
      const f = byNode.get(o)
      // The current control stays in the list (as a place to count from), unless a dialog now covers it.
      if (!f || !scope.inTopModal(o)) return
      if (f === current.value || (!f.disabled() && isShown(o))) out.push(f)
    })
    return out
  }

  return {
    current,
    visible,
    register(focusable) {
      byNode.set(focusable.node, focusable)
      return () => {
        byNode.delete(focusable.node)
        if (current.value === focusable) current.value = undefined
      }
    },
    controls() {
      const out: Focusable[] = []
      scene.traverse((o) => {
        const f = byNode.get(o)
        if (f && scope.inTopModal(o) && isShown(o)) out.push(f)
      })
      return out
    },
    move(direction) {
      const list = order()
      // A dialog just opened and is not laid out yet: keep Tab in the scene, focus nowhere new.
      if (list.length === 0) return scope.modalStack.value.length > 0
      const at = current.value ? list.indexOf(current.value) : -1
      let next = at < 0 ? (direction > 0 ? 0 : list.length - 1) : at + direction
      if (next < 0 || next >= list.length) {
        if (!wrap() && scope.modalStack.value.length === 0) {
          // Leave DOM focus alone: the browser's Tab moves it on from here.
          current.value = undefined
          visible.value = false
          return false
        }
        next = (next + list.length) % list.length
      }
      set(list[next]!)
      scrollIntoView(list[next]!.node)
      visible.value = true
      return true
    },
    set,
    note(focusable) {
      if (current.value !== focusable && byNode.has(focusable.node)) current.value = focusable
    },
    notePress(object) {
      for (let o: Object3D | null | undefined = object; o; o = o.parent) {
        const f = byNode.get(o)
        if (f) return void (current.value = f)
      }
    },
    home: focusHome,
    key(key) {
      const f = current.value
      // Not on a control that has since been hidden (a closed dialog) or covered by a modal.
      if (!f || f.disabled() || !visible.value || !isShown(f.node) || !scope.inTopModal(f.node)) return false
      if (key === 'Enter' || key === ' ') {
        if (!f.activate) return false
        f.activate()
        return true
      }
      if (key.startsWith('Arrow')) return f.arrow?.(key as ArrowKey) ?? false
      return false
    },
  }
}

/** The ring is this far (dmm) outside the control. */
const RING_GAP = 3
const RING_WIDTH = 2

/** How a focusable control draws focus. */
export interface FocusRingOptions {
  /** Corner radius (dmm) of the control, so the ring follows its shape. */
  radius?: () => number
  /** Draw the ring just inside the edge: for rows of a scrolling list, which clips anything outside. */
  inside?: boolean
  /** `false`: no ring, the control shows focus itself (a text field's border). */
  ring?: boolean
}

/** The ring: an outline just outside the control, as an absolute child, so it never moves the layout. */
function ringProperties(theme: ReturnType<typeof useXrTheme>, focused: () => boolean, options: FocusRingOptions) {
  const t = theme.value
  const outset = options.inside ? 0 : RING_GAP + RING_WIDTH
  return {
    positionType: 'absolute',
    positionTop: -outset,
    positionLeft: -outset,
    positionRight: -outset,
    positionBottom: -outset,
    borderWidth: RING_WIDTH,
    borderColor: t.colors.focusRing,
    borderRadius: (options.radius?.() ?? t.radius.md) + outset,
    display: focused() && options.ring !== false ? 'flex' : 'none',
    pointerEvents: 'none',
  }
}

/**
 * An `aria-label` attribute on the component (`<XrSlider aria-label="Volume">`)
 * names it for screen readers, over its own text. The components take no
 * attrs of their own (`inheritAttrs: false`), so it is read from there.
 */
function withAriaLabel(describe: Focusable['describe']): Focusable['describe'] {
  const attrs = getCurrentInstance()?.attrs
  if (!attrs) return describe
  return () => {
    const info = describe?.() ?? { role: 'button' as const }
    const label = attrs['aria-label'] ?? attrs.ariaLabel
    return typeof label === 'string' && label.trim() ? { ...info, label } : info
  }
}

/**
 * Makes a control reachable with Tab and draws its focus ring.
 * Call in setup() after the control's node exists.
 */
export function useFocusable(
  node: UikitComponent,
  options: Omit<Focusable, 'node'> & FocusRingOptions,
): {
  focused: ComputedRef<boolean>
  /** Moves key focus on by one control: Tab from a text field, or after an arrow chose a neighbour. */
  moveFocus(direction: 1 | -1): boolean
  /** Records that this control took focus by itself. */
  noteFocus(): void
  /** Gives DOM focus back to the canvas. */
  focusHome(): void
} {
  const keyFocus = inject(KEY_FOCUS, undefined)
  const theme = useXrTheme()
  const focusable: Focusable = { node, ...options, describe: withAriaLabel(options.describe) }
  if (keyFocus) onBeforeUnmount(keyFocus.register(focusable))
  const focused = computed(() => keyFocus?.current.value === focusable && keyFocus.visible.value)
  const ring = useChildNode(node, () => ringProperties(theme, () => focused.value, options))
  ring.name = 'focus-ring'
  return {
    focused,
    moveFocus: (direction) => keyFocus?.move(direction) ?? false,
    noteFocus: () => keyFocus?.note(focusable),
    focusHome: () => keyFocus?.home(),
  }
}

/**
 * useFocusable for a node that exists only after mount (an XrBox from a
 * template ref): registers it, and draws its ring, whenever `target` gives
 * one. For the headless composables.
 */
export function useFocusableTarget(
  target: () => UikitComponent | undefined,
  options: Omit<Focusable, 'node'> & FocusRingOptions,
): { focused: ComputedRef<boolean>; moveFocus(direction: 1 | -1): boolean } {
  const keyFocus = inject(KEY_FOCUS, undefined)
  const theme = useXrTheme()
  const current = shallowRef<Focusable>()
  const focused = computed(() => current.value != null && keyFocus?.current.value === current.value && keyFocus.visible.value)
  let cleanup: (() => void) | undefined
  watch(
    target,
    (node) => {
      cleanup?.()
      cleanup = undefined
      current.value = undefined
      if (!node || !keyFocus) return
      const focusable: Focusable = { node, ...options }
      const unregister = keyFocus.register(focusable)
      const properties = () => ringProperties(theme, () => focused.value, options)
      const ring = markRaw(new Container(properties() as never))
      ring.name = 'focus-ring'
      node.add(ring)
      const stop = watch(properties, (next) => ring.resetProperties(next as never))
      current.value = focusable
      cleanup = () => {
        unregister()
        stop()
        ring.dispose()
        node.remove(ring)
      }
    },
    { immediate: true, flush: 'post' },
  )
  onBeforeUnmount(() => cleanup?.())
  return { focused, moveFocus: (direction) => keyFocus?.move(direction) ?? false }
}

/** The pointer event a keyboard press passes where a control's event carries one. */
export const KEYBOARD_EVENT = Object.freeze({ details: { type: 'keyboard' } })
