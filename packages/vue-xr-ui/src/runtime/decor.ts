import { getCurrentInstance, markRaw, onBeforeUnmount, watch, type ComponentInternalInstance, type InjectionKey } from 'vue'
import { Container, Text, type Component as UikitComponent } from '@pmndrs/uikit'
import type { Decor, DecorAnimation } from '@vue-xr-ui/tokens'
import type { FrameHub } from './context'
import { resolveEffects } from './effects'

/** The opacity of the layout root's entrance (motion.ts), 1 when at rest. */
export const ENTER_OPACITY: InjectionKey<() => number> = Symbol('vue-xr-ui-enter-opacity')

/**
 * Theme ornaments (`components.<Name>.decor`): extra uikit nodes under a
 * component's root, absolutely placed, never hit by pointers. A component's
 * useComponentStyle registers its decor here; useUikitNode attaches it once
 * the node exists, so no component has to render it.
 */
const pending = new WeakMap<ComponentInternalInstance, () => Decor[] | undefined>()

export function registerDecor(decor: () => Decor[] | undefined) {
  const instance = getCurrentInstance()
  if (instance) pending.set(instance, decor)
}

interface Placed {
  node: UikitComponent
  item: Decor
  /** What was last written, to skip frames where nothing changed. */
  last: string
}

/**
 * Builds the registered decor under `node` and animates it from the frame
 * hub. `opacity` is the root's entrance opacity: uikit inherits opacity
 * instead of multiplying it, so an ornament that sets its own would stay
 * lit while its panel fades in. With reduced motion loops stand still.
 */
export function attachDecor(node: UikitComponent, hub: FrameHub | undefined, opacity: () => number, reduced: () => boolean) {
  const instance = getCurrentInstance()
  const decor = instance && pending.get(instance)
  if (!decor) return
  let placed: Placed[] = []
  let clock = 0

  const dynamic = (item: Decor) => {
    const out: Record<string, number | string> = item.animate ? sample(item.animate, clock) : {}
    out.opacity = Number(out.opacity ?? item.ui.opacity ?? 1) * opacity()
    return out
  }
  const clear = () => {
    for (const { node: child } of placed) {
      node.remove(child)
      child.dispose()
    }
    placed = []
  }
  const build = (list: Decor[] | undefined) => {
    clear()
    for (const item of list ?? []) {
      const initial = dynamic(item)
      const properties = resolveEffects({
        positionType: 'absolute',
        pointerEvents: 'none',
        // uikit draws children after their parent and offers no way under it
        // (a negative zIndexOffset breaks its instancing), so `behind` drops
        // the ornament under the whole layout root: right for root panels.
        ...(item.layer === 'behind' ? { zIndex: -1 } : {}),
        ...item.ui,
        ...initial,
      })
      const child = markRaw(item.text != null ? new Text({ text: item.text, ...properties } as never) : new Container(properties as never))
      child.userData.xrDecor = true
      node.add(child)
      placed.push({ node: child, item, last: JSON.stringify(initial) })
    }
    node.root.peek()?.requestCalculateLayout?.()
  }

  watch(decor, build, { immediate: true, deep: true })
  const stop = hub?.add((delta) => {
    if (!placed.length) return
    if (!reduced()) clock += delta / 1000
    for (const entry of placed) {
      const next = dynamic(entry.item)
      const key = JSON.stringify(next)
      if (key === entry.last) continue
      entry.last = key
      entry.node.setProperties(next as never)
    }
  })
  onBeforeUnmount(() => {
    stop?.()
    clear()
  })
}

/** The animated properties at `time` seconds. */
export function sample(animate: DecorAnimation[], time: number): Record<string, number | string> {
  const out: Record<string, number | string> = {}
  for (const a of animate) {
    const phase = (((time / a.period + (a.offset ?? 0)) % 1) + 1) % 1
    const k = a.ease === 'linear' ? phase : a.ease === 'blink' ? (phase < 0.5 ? 1 : 0) : 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)
    const value = a.from + (a.to - a.from) * k
    out[a.property] = a.unit ? `${value}${a.unit}` : value
  }
  return out
}
