import { inject, shallowRef, type InjectionKey, type ShallowRef } from 'vue'
import type { Object3D } from 'three'
import type { TextTarget } from './text-target'

/**
 * Text focus and modal dialogs of one scene. <XrScene> provides one, so two
 * canvases on a page (docs demos) keep them apart: a dialog open in one
 * does not block fields in the other, and Escape closes only its own.
 */
export interface FocusScope {
  /**
   * The text field the user last focused. <XrKeyboard> without a v-model
   * types into it. A field stays the target after it loses DOM focus (a
   * mouse click on a key blurs it), until another field is focused or it
   * unmounts.
   */
  readonly activeTextTarget: ShallowRef<TextTarget | undefined>
  /**
   * Counts every time a text field takes focus, the same field again
   * included. A keyboard closed with its hide key opens again on the next.
   */
  readonly textFocusCount: ShallowRef<number>
  /**
   * Open modal dialogs, oldest first. While one is open, only what is inside
   * the topmost one may take text focus, and Escape is for the topmost only.
   */
  readonly modalStack: ShallowRef<readonly Object3D[]>
  /**
   * The renderOrder / pointerEventsOrder each open dialog draws at, over its
   * backdrop. An XrKeyboard typing into a field inside the top dialog goes
   * above it, or the backdrop would swallow its rays.
   */
  readonly modalLayers: WeakMap<Object3D, number>
  /** The layer of the topmost dialog, when the field being typed into is inside it. */
  activeModalLayer(): number | undefined
  /** Whether `node` may take focus now: no modal is open, or it is inside the topmost one. */
  inTopModal(node: Object3D): boolean
  /**
   * Pushes a dialog. A text field outside it loses focus and stops being the
   * keyboard's target, until `closeModal` puts both back.
   */
  openModal(node: Object3D): void
  closeModal(node: Object3D): void
}

export const FOCUS_SCOPE: InjectionKey<FocusScope> = Symbol('vue-xr-ui:focus-scope')

/** Per open dialog: the field to give focus back to when it closes. */
interface FocusReturn {
  target: TextTarget | undefined
  wasFocused: boolean
}

const contains = (ancestor: Object3D, node: Object3D) => {
  for (let o: Object3D | null = node; o; o = o.parent) if (o === ancestor) return true
  return false
}

/** Laid out and shown: not in a closed dialog or a hidden tab. */
const isShown = (node: Object3D) => (node as { isVisible?: { value: boolean } }).isVisible?.value !== false

export function createFocusScope(): FocusScope {
  const activeTextTarget = shallowRef<TextTarget>()
  const textFocusCount = shallowRef(0)
  const modalStack = shallowRef<readonly Object3D[]>([])
  const modalLayers = new WeakMap<Object3D, number>()
  const returns = new Map<Object3D, FocusReturn>()

  const inTopModal = (node: Object3D) => {
    const top = modalStack.value.at(-1)
    return !top || contains(top, node)
  }

  return {
    activeTextTarget,
    textFocusCount,
    modalStack,
    modalLayers,
    inTopModal,
    activeModalLayer() {
      const top = modalStack.value.at(-1)
      const target = activeTextTarget.value
      if (!top || !target?.node || !contains(top, target.node)) return undefined
      return modalLayers.get(top)
    },
    openModal(node) {
      const target = activeTextTarget.value
      if (!returns.has(node)) returns.set(node, { target, wasFocused: target?.focused?.() ?? false })
      modalStack.value = [...modalStack.value.filter((n) => n !== node), node]
      if (target?.node && !inTopModal(target.node)) {
        target.blur?.()
        activeTextTarget.value = undefined
      }
    },
    closeModal(node) {
      const stack = modalStack.value
      const index = stack.indexOf(node)
      if (index < 0) return
      const saved = returns.get(node)
      returns.delete(node)
      modalStack.value = stack.filter((n) => n !== node)

      // A field inside the closing dialog must not keep typing while hidden.
      const active = activeTextTarget.value
      if (active?.node && contains(node, active.node)) {
        active.blur?.()
        activeTextTarget.value = undefined
      }

      // Closed from under another dialog: the one above inherits where focus goes back to.
      const above = stack[index + 1]
      if (above) {
        if (saved) returns.set(above, saved)
        return
      }
      const target = saved?.target
      if (!target?.node || !target.node.parent || contains(node, target.node) || !inTopModal(target.node)) return
      // Not into a field of another closed dialog (still in the scene, just hidden).
      if (!isShown(target.node)) return
      activeTextTarget.value = target
      if (saved?.wasFocused) target.focus?.()
    },
  }
}

/** Components used outside <XrScene> (unit tests) share one page-wide scope. */
let pageScope: FocusScope | undefined

/** The focus scope of the surrounding <XrScene>. Call in setup(). */
export function useFocusScope(): FocusScope {
  return inject(FOCUS_SCOPE, undefined) ?? (pageScope ??= createFocusScope())
}
