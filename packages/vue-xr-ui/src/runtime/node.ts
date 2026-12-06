import { Comment, Fragment, Text, getCurrentInstance, h, inject, isVNode, markRaw, onBeforeUnmount, onMounted, onUpdated, provide, useAttrs, watch, type ComponentInternalInstance, type Slots, type VNode, type VNodeChild } from 'vue'
import { Container, type Component as UikitComponent } from '@pmndrs/uikit'
import { DoubleSide, MeshBasicMaterial, type Object3D } from 'three'
import { FRAME_HUB, PRESS_HUB, UIKIT_PARENT } from './context'
import { resolveEffects } from './effects'
import { ENTER_OPACITY, attachDecor } from './decor'
import { useEnterMotion } from './motion'
import { useXrTheme } from '../composables/useXrTheme'
import { useXrReducedMotion } from '../composables/useXrReducedMotion'
import { defaultFontFamilies } from './fonts'

/**
 * uikit's panel material, but drawn from both sides. uikit forces
 * `side = FrontSide` right after it creates a panel material, so the side
 * is pinned on the prototype and assignments are ignored.
 */
export class DoubleSidedPanelMaterial extends MeshBasicMaterial {}
Object.defineProperty(DoubleSidedPanelMaterial.prototype, 'side', {
  get: () => DoubleSide,
  set: () => {},
  configurable: true,
})

type Properties = Record<string, unknown>

/**
 * Defaults for every layout root, inherited by its whole tree.
 *
 * `pointerEventsType`: UI ignores grab pointers. A tracked hand carries a
 * grab pointer and a touch pointer on the same fingertip; when both hit a
 * button at the same distance the grab pointer wins, and a poke never
 * presses anything. Grabbing is for objects, not for buttons.
 *
 * `fontFamilies`: Inter with Cyrillic (see fonts.ts). A root can still set
 * its own through its properties.
 *
 * `panelMaterialClass`: the root's background (a window, a panel, a popup)
 * shows from behind too, as a plain plate, so UI does not vanish when you
 * walk around it. Not inherited: inner panels, text and icons stay
 * front-only, so nothing shows through mirrored.
 */
export const ROOT_DEFAULTS: Properties = {
  pointerEventsType: { deny: 'grab' },
  fontFamilies: defaultFontFamilies,
  panelMaterialClass: DoubleSidedPanelMaterial,
}

/**
 * Binds one uikit component to the lifetime of a Vue component.
 *
 * - A layout root (no uikit parent) is rendered through TresJS as
 *   `<primitive :object>`, so it lands in the three.js scene like any other
 *   Tres object, and receives attrs such as `position` and `rotation`. Its
 *   per-frame `update` (where yoga layout runs) is driven from <XrScene>.
 * - A nested node attaches itself to its parent uikit node directly and
 *   renders only its children. Going through TresJS here would break uikit:
 *   TresJS wraps primitives in a Proxy, so `child.parent` would become that
 *   Proxy instead of the parent component and uikit would treat every child
 *   as a separate root.
 *
 * Components using this must set `inheritAttrs: false`; `render` forwards
 * attrs to the root primitive itself.
 */
/** The uikit node each Vue component instance owns, to find children in template order. */
const instanceNodes = new WeakMap<ComponentInternalInstance, UikitComponent>()
/** Per uikit node with a Vue owner: re-sorts its children into template order. */
const reorderers = new WeakMap<UikitComponent, () => void>()

/**
 * The direct uikit children of `parent`, in the order their components
 * appear in the rendered vnode tree under `vnode`. Stops at components that
 * own a node (their children are theirs); goes through any other component.
 */
function collectChildren(vnode: VNode, parent: UikitComponent, out: UikitComponent[]) {
  const instance = vnode.component
  if (instance) {
    const node = instanceNodes.get(instance)
    if (node) {
      if (node.parent === parent) out.push(node)
      return
    }
    if (instance.subTree) collectChildren(instance.subTree, parent, out)
    return
  }
  if (Array.isArray(vnode.children)) for (const child of vnode.children) if (isVNode(child)) collectChildren(child, parent, out)
}

/**
 * Children are appended as they mount: in template order on first mount,
 * but a child shown later (`v-if`, a new `v-for` item) lands last. Put the
 * component children back in template order. uikit sorts its flex children
 * by `parent.children` when it lays out, so reorder that array in place and
 * ask for a layout; anatomy nodes (a slider's track, a focus ring) keep
 * their slots.
 */
function reorderChildren(parent: UikitComponent, owner: ComponentInternalInstance) {
  const wanted: UikitComponent[] = []
  collectChildren(owner.subTree, parent, wanted)
  if (wanted.length < 2) return
  const set = new Set<Object3D>(wanted)
  const slots: number[] = []
  parent.children.forEach((child, i) => set.has(child) && slots.push(i))
  if (slots.length !== wanted.length || slots.every((slot, i) => parent.children[slot] === wanted[i])) return
  slots.forEach((slot, i) => (parent.children[slot] = wanted[i]!))
  parent.root.peek()?.requestCalculateLayout?.()
}

export function useUikitNode<T extends UikitComponent>(
  create: (initial: Properties) => T,
  properties: (ctx: { isRoot: boolean }) => Properties,
): { node: T; isRoot: boolean; render: (children?: VNodeChild, rootAttrs?: Record<string, unknown>) => VNode } {
  const parent = inject(UIKIT_PARENT, undefined)
  const isRoot = parent == null
  const attrs = useAttrs()
  const hub = inject(FRAME_HUB, undefined)
  // The theme's entrance plays on layout roots only: a whole window or panel
  // comes in, its contents with it.
  const theme = isRoot ? useXrTheme() : undefined
  const reduced = useXrReducedMotion()
  const enter = isRoot
    ? useEnterMotion(() => theme!.value.motion, hub, () => reduced.value, () => properties({ isRoot }).display !== 'none')
    : undefined
  // A root's plate shows from behind, so its shader does too (effects.ts).
  const getProperties = () =>
    isRoot ? resolveEffects({ ...ROOT_DEFAULTS, ...properties({ isRoot }), ...enter!.value }, true) : resolveEffects(properties({ isRoot }))
  // uikit's opacity is inherited, not multiplied: ornaments that set their
  // own scale it by the entrance's, so they fade in with their root.
  const enterOpacity = enter ? () => enter.value.opacity ?? 1 : inject(ENTER_OPACITY, () => 1)
  if (enter) provide(ENTER_OPACITY, enterOpacity)
  const node = markRaw(create(getProperties()))

  // The getter rebuilds the object whenever any reactive input changes.
  // resetProperties (not setProperties) so that removed keys are cleared too.
  watch(getProperties, (next) => node.resetProperties(next as never))

  // `name` works like on any three.js object: scene.getObjectByName(...).
  watch(() => attrs.name, (name) => (node.name = typeof name === 'string' ? name : ''), { immediate: true })

  provide(UIKIT_PARENT, node)
  attachDecor(node, hub, enterOpacity, () => reduced.value)

  const instance = getCurrentInstance()
  if (instance) {
    instanceNodes.set(instance, node)
    const reorder = () => reorderChildren(node, instance)
    onMounted(() => reorderers.set(node, reorder))
    // Its own template changed (a v-if or v-for in it or in a slot it renders).
    onUpdated(reorder)
    onBeforeUnmount(() => reorderers.delete(node))
  }

  if (isRoot) {
    if (!hub) throw new Error('[vue-xr-ui] vue-xr-ui components must be placed inside <XrScene>.')
    onBeforeUnmount(hub.add((delta) => node.update(delta)))
    const presses = inject(PRESS_HUB, undefined)
    if (presses) onBeforeUnmount(presses.addRoot(node))
  } else {
    // Setup runs in template order, so siblings are added in the right order
    // on first mount. A child mounted later is appended; once mounted, it
    // asks the parent to put it in its template place (for a v-if inside a
    // component of its own, which does not update the parent).
    parent.add(node)
    onMounted(() => reorderers.get(parent)?.())
  }

  onBeforeUnmount(() => node.dispose())

  // `rootAttrs` override attrs on the root primitive (a window moved by hand keeps its new place).
  const render = (children?: VNodeChild, rootAttrs?: Record<string, unknown>) =>
    isRoot ? h('primitive', { ...attrs, ...rootAttrs, object: node }, children as never) : h(Fragment, null, asArray(children))

  return { node, isRoot, render }
}

/**
 * A uikit container that is part of a control's own anatomy (a slider's
 * track, a toggle's thumb), created without a Vue component of its own.
 * Children are added in call order.
 */
export function useChildNode(parent: UikitComponent, properties: () => Properties): Container {
  const resolved = () => resolveEffects(properties())
  const node = markRaw(new Container(resolved() as never))
  watch(resolved, (next) => node.resetProperties(next as never))
  parent.add(node)
  onBeforeUnmount(() => node.dispose())
  return node
}

/**
 * A Fragment's children must be an array: Vue moves them when a keyed list
 * around it reorders (a button's icon switching sides), and a null or
 * single child crashes that move.
 */
const asArray = (children: VNodeChild): VNodeChild[] => (Array.isArray(children) ? children : children == null ? [] : [children])

/** Returns the slot's content as a string if it is plain text only, else undefined. */
export function slotText(slots: Slots): string | undefined {
  const nodes = slots.default?.()
  if (!nodes) return undefined
  let text = ''
  for (const vnode of flatten(nodes)) {
    if (vnode.type === Comment) continue
    if (vnode.type !== Text) return undefined
    text += String(vnode.children ?? '')
  }
  return text
}

function flatten(nodes: VNode[]): VNode[] {
  return nodes.flatMap((n) => (Array.isArray(n.children) && typeof n.type === 'symbol' ? flatten(n.children as VNode[]) : [n]))
}
