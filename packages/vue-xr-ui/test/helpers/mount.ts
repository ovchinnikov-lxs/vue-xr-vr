import { createRenderer, defineComponent, h, nextTick, provide, type Component, type VNodeChild } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { Group, Scene, Vector3, type Object3D } from 'three'
import { createKeyFocus, KEY_FOCUS, type KeyFocus } from '../../src/runtime/focus'
import { createFocusScope, FOCUS_SCOPE, type FocusScope } from '../../src/runtime/modal'
import { FRAME_HUB, PRESS_HUB, type FrameCallback, type ScenePointerEvent } from '../../src/runtime/context'

/**
 * Mounts vue-xr-ui components in Node without TresJS or WebGL: a renderer
 * whose host nodes are plain objects. A layout root renders
 * `h('primitive', { object })`; the harness records those objects, so tests
 * drive the real uikit nodes the components build.
 */
interface HostNode {
  type: string
  props: Record<string, unknown>
  text?: string
}

// uikit loads its font atlas as an image the first time text shows. Node has
// no DOM: give three's ImageLoader an image that never loads, so text stays
// unrendered (layout and behaviour do not need glyphs).
if (typeof document === 'undefined') {
  const image = () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} })
  ;(globalThis as { document?: unknown }).document = { createElementNS: image, createElement: image }
}

/** Host tree links, kept off the nodes: a host node may be a three.js object (`TresGroup`). */
const hostParent = new WeakMap<object, HostNode>()
const hostChildren = new WeakMap<object, object[]>()
const kids = (node: object) => hostChildren.get(node) ?? (hostChildren.set(node, []), hostChildren.get(node)!)

const renderer = createRenderer<HostNode, HostNode>({
  // `TresGroup` (XrAnchor's group) is a real Group, as TresJS would make it.
  createElement: (type) => (type === 'TresGroup' ? (new Group() as unknown as HostNode) : { type, props: {} }),
  createText: (text) => ({ type: '#text', props: {}, text }),
  createComment: (text) => ({ type: '#comment', props: {}, text }),
  setText: (node, text) => void (node.text = text),
  setElementText: (node, text) => void (node.text = text),
  insert(child, parent, anchor) {
    hostParent.set(child, parent)
    const list = kids(parent)
    const i = anchor ? list.indexOf(anchor) : -1
    if (i >= 0) list.splice(i, 0, child)
    else list.push(child)
  },
  remove(child) {
    const p = hostParent.get(child)
    if (p) kids(p).splice(kids(p).indexOf(child), 1)
    hostParent.delete(child)
  },
  patchProp(el, key, _prev, next) {
    if (el instanceof Group) {
      const v = next as number[] | undefined
      if ((key === 'position' || key === 'rotation') && Array.isArray(v)) el[key].set(v[0]!, v[1]!, v[2]!)
      return
    }
    el.props[key] = next
    // Like TresJS: `position` / `rotation` attrs on a <primitive> go to its object.
    const object = el.props.object as Object3D | undefined
    if (el.type !== 'primitive' || !object) return
    for (const k of ['position', 'rotation'] as const) {
      const v = el.props[k] as number[] | undefined
      if (Array.isArray(v) && (key === k || key === 'object')) object[k].set(v[0]!, v[1]!, v[2]!)
    }
  },
  parentNode: (node) => hostParent.get(node) ?? null,
  nextSibling: (node) => {
    const p = hostParent.get(node)
    if (!p) return null
    const list = kids(p)
    return (list[list.indexOf(node) + 1] as HostNode | undefined) ?? null
  },
})

/** Every host node under `node`, depth first. */
const walk = (node: object): object[] => kids(node).flatMap((child) => [child, ...walk(child)])

export interface Harness {
  /** Every layout root's uikit node, in mount order. */
  roots(): UikitComponent[]
  /** The first uikit node (searching all roots) with this `name`. */
  byName<T = UikitComponent>(name: string): T
  /** Runs every frame callback once (`delta` ms). */
  frame(delta?: number, xrFrame?: XRFrame): void
  /** Sends a pointerdown to the scene's press hub listeners. */
  sceneDown(event: ScenePointerEvent): void
  /** Waits for yoga (loaded async) and runs frames until every root is laid out. */
  settle(): Promise<void>
  unmount(): void
  frames: Set<FrameCallback>
  scene: Scene
  keyFocus: KeyFocus
  focusScope: FocusScope
  /** The Groups that `TresGroup` elements made (XrFollow, XrAnchor...), in tree order. */
  groups(): Group[]
  /** The objects of every `<primitive>` element, in tree order. */
  primitives(): Object3D[]
  /** Whether Tab wraps (as in a session). */
  wrap: { value: boolean }
}

export function mount(render: () => VNodeChild, provides: Array<[unknown, unknown]> = [], appProvides: Array<[unknown, unknown]> = []): Harness {
  const frames = new Set<FrameCallback>()
  const downs = new Set<(e: ScenePointerEvent) => void>()
  const rootNodes = new Set<UikitComponent>()
  const scene = new Scene()
  const focusScope = createFocusScope()
  const wrap = { value: false }
  const keyFocus = createKeyFocus(scene, focusScope, () => {}, () => wrap.value)
  const host: HostNode = { type: 'root', props: {} }
  const Wrapper = defineComponent({
    setup() {
      provide(FRAME_HUB, { add: (cb: FrameCallback) => (frames.add(cb), () => frames.delete(cb)) })
      provide(PRESS_HUB, {
        addRoot: (root: UikitComponent) => {
          // A root in the three.js scene, as TresJS puts it there: uikit enables its properties then.
          rootNodes.add(root)
          scene.add(root)
          return () => (rootNodes.delete(root), scene.remove(root))
        },
        onDown: (cb: (e: ScenePointerEvent) => void) => (downs.add(cb), () => downs.delete(cb)),
      } as never)
      provide(FOCUS_SCOPE, focusScope)
      provide(KEY_FOCUS, keyFocus)
      for (const [key, value] of provides) provide(key as never, value)
      return () => render()
    },
  })
  const app = renderer.createApp(Wrapper as Component)
  for (const [key, value] of appProvides) app.provide(key as never, value)
  app.config.warnHandler = () => {}
  app.mount(host)
  const all = () => [...rootNodes]
  const find = (node: UikitComponent, name: string): UikitComponent | undefined => {
    if (node.name === name) return node
    for (const child of node.children) {
      const hit = find(child as UikitComponent, name)
      if (hit) return hit
    }
  }
  return {
    groups: () => walk(host).filter((n): n is Group => n instanceof Group),
    primitives: () => walk(host).flatMap((n) => ((n as HostNode).type === 'primitive' ? [(n as HostNode).props.object as Object3D] : [])),
    frames,
    scene,
    keyFocus,
    focusScope,
    wrap,
    roots: all,
    byName<T>(name: string) {
      for (const root of all()) {
        const hit = find(root, name)
        if (hit) return hit as T
      }
      throw new Error(`no node named ${name}`)
    },
    frame(delta = 16, xrFrame) {
      for (const cb of [...frames]) cb(delta, xrFrame)
    },
    sceneDown(event) {
      for (const cb of [...downs]) cb(event)
    },
    async settle() {
      for (let i = 0; i < 200; i++) {
        await nextTick()
        for (const cb of [...frames]) cb(16, undefined)
        // Shown uikit roots only: a hidden dialog never gets a size, a backdrop mesh has none.
        const laidOut = (root: UikitComponent) => !root.size || root.properties.value.display === 'none' || root.size.value != null
        if (all().every(laidOut)) {
          for (const cb of [...frames]) cb(16, undefined)
          return
        }
        await new Promise((r) => setTimeout(r, 5))
      }
      throw new Error('layout did not settle')
    },
    unmount: () => app.unmount(),
  }
}

export { h, nextTick }

let nextPointer = 100

/** A pointer event as @pmndrs/pointer-events delivers it to a uikit node's listeners. */
export function pointerEvent(type: string, extra: Record<string, unknown> = {}) {
  return { type, pointerId: 1, point: new Vector3(), object: { setPointerCapture() {}, releasePointerCapture() {} }, stopPropagation() {}, ...extra }
}

/** Dispatches pointer events on a uikit node (what a ray, a mouse or a fingertip does). */
export function fire(node: Object3D, type: string, extra: Record<string, unknown> = {}) {
  node.dispatchEvent(pointerEvent(type, extra) as never)
}

/** Down and up on `node` with a fresh pointer: a press with any input. */
export function press(node: Object3D, extra: Record<string, unknown> = {}) {
  const pointerId = nextPointer++
  fire(node, 'pointerdown', { pointerId, ...extra })
  fire(node, 'pointerup', { pointerId, ...extra })
}

/** A bare app on the test renderer (no scene around it), for plugin and error tests. */
export function createTestApp(root: Component) {
  const app = renderer.createApp(root)
  app.config.warnHandler = () => {}
  return { app, mount: () => app.mount({ type: 'root', props: {} }) }
}
