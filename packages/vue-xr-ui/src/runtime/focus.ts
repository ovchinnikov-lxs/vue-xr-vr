import { computed, inject, onBeforeUnmount, shallowRef, ref, type ComputedRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'
import type { Object3D } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { useXrTheme } from '../composables/useXrTheme'
import { useChildNode } from './node'
import type { FocusScope } from './modal'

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

/**
 * Laid out and shown. uikit keeps `isVisible` per component (false under
 * `display: none`, a closed dialog, a hidden tab); its containers' own
 * three.js `visible` says nothing, as their panels draw in the root's
 * instanced mesh. Other objects (a root's parent group) count by `visible`.
 */
const isShown = (node: Object3D) => {
  for (let o: Object3D | null = node; o; o = o.parent) {
    const uikit = (o as { isVisible?: { value: boolean } }).isVisible
    if (uikit ? uikit.value === false : !o.visible) return false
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
      if (f && (f === current.value || (!f.disabled() && isShown(o) && scope.inTopModal(o)))) out.push(f)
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
    move(direction) {
      const list = order()
      if (list.length === 0) return false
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

/**
 * Makes a control reachable with Tab and draws its focus ring: an outline
 * just outside it, as an absolute child, so it never moves the layout.
 * Call in setup() after the control's node exists.
 */
export function useFocusable(
  node: UikitComponent,
  options: Omit<Focusable, 'node'> & {
    /** Corner radius (dmm) of the control, so the ring follows its shape. */
    radius?: () => number
    /** Draw the ring just inside the edge: for rows of a scrolling list, which clips anything outside. */
    inside?: boolean
    /** `false`: no ring, the control shows focus itself (a text field's border). */
    ring?: boolean
  },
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
  const focusable: Focusable = { node, ...options }
  if (keyFocus) onBeforeUnmount(keyFocus.register(focusable))
  const focused = computed(() => keyFocus?.current.value === focusable && keyFocus.visible.value)
  const outset = options.inside ? 0 : RING_GAP + RING_WIDTH
  const ring = useChildNode(node, () => {
    const t = theme.value
    return {
      positionType: 'absolute',
      positionTop: -outset,
      positionLeft: -outset,
      positionRight: -outset,
      positionBottom: -outset,
      borderWidth: RING_WIDTH,
      borderColor: t.colors.focusRing,
      borderRadius: (options.radius?.() ?? t.radius.md) + outset,
      display: focused.value && options.ring !== false ? 'flex' : 'none',
      pointerEvents: 'none',
    }
  })
  ring.name = 'focus-ring'
  return {
    focused,
    moveFocus: (direction) => keyFocus?.move(direction) ?? false,
    noteFocus: () => keyFocus?.note(focusable),
    focusHome: () => keyFocus?.home(),
  }
}

/** The pointer event a keyboard press passes where a control's event carries one. */
export const KEYBOARD_EVENT = Object.freeze({ details: { type: 'keyboard' } })
