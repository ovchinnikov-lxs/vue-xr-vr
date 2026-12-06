import { defineComponent, h, provide, shallowRef, type PropType } from 'vue'
import { Box3, Object3D, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { useXrFrame } from '../composables/useXrFrame'
import { XR_ARC } from '../runtime/context'

const box = new Box3()
const boxSize = new Vector3()
// Measured once, unturned: the arc turns them, and a world box would then grow.
const measured = new WeakMap<Object3D, number>()

/**
 * Width in metres of a child: a uikit root from its layout (undefined until
 * laid out), anything else from its bounding box (0 if it has none: skipped).
 */
function widthOf(object: Object3D): number | undefined {
  const node = object as Partial<UikitComponent>
  if (node.size && node.properties) {
    const size = node.size.value
    const pixelSize = (node.properties.value as { pixelSize?: number }).pixelSize
    return size && size[0] > 0 && pixelSize ? size[0] * pixelSize * object.scale.x : undefined
  }
  let width = measured.get(object)
  if (width == null) {
    const rotation = object.rotation.y
    object.rotation.y = 0
    object.updateMatrixWorld(true)
    box.setFromObject(object)
    object.rotation.y = rotation
    object.updateMatrixWorld(true)
    width = box.isEmpty() ? 0 : box.getSize(boxSize).x
    measured.set(object, width)
  }
  return width
}

const hidden = (object: Object3D) =>
  !object.visible || ((object as Partial<UikitComponent>).properties?.value as { display?: string } | undefined)?.display === 'none'

/**
 * Lays panels side by side on an arc around the viewer, each turned to face
 * the centre: a dashboard of rooms, a row of tools. The curved row of
 * spatial UI, so every panel is the same distance from the eyes.
 *
 * ```vue
 * <XrArc :radius="1.3" :height="1.35">
 *   <XrWindow v-for="room in rooms" :key="room.id" :name="room.id">...</XrWindow>
 * </XrArc>
 * ```
 *
 * Children are root panels and windows (or any three.js object), without a
 * `position`; the arc is centred straight ahead (−z) of its own position,
 * which is where the viewer stands. It re-arranges when a child is added,
 * removed, shown, hidden or changes width. A window the user carries
 * somewhere else (or one that is anchored, or moved by `useXrWorkspace`)
 * leaves the arc and stays where it was put.
 */
export const XrArc = defineComponent({
  name: 'XrArc',
  inheritAttrs: false,
  props: {
    /** Distance from the centre (the viewer) to the panels, in metres. */
    radius: { type: Number, default: 1.3 },
    /** Space between neighbours along the arc, in metres. */
    spacing: { type: Number, default: 0.08 },
    /** Height of the panel centres above the arc's position (the floor), in metres. */
    height: { type: Number, default: 1.35 },
    /** `center`: each panel faces the centre. `forward`: all face the same way, like a flat row bent onto the arc. */
    facing: { type: String as PropType<'center' | 'forward'>, default: 'center' },
  },
  emits: {
    /** The panels were (re)arranged: how many are on the arc now. */
    arrange: (_count: number) => true,
  },
  setup(props, { slots, attrs, emit }) {
    const group = shallowRef<Object3D>()
    const released = new WeakSet<Object3D>()
    provide(XR_ARC, { release: (object) => released.add(object), owns: (parent) => parent === group.value })

    let last: { child: Object3D; width: number }[] = []
    let settings = ''
    useXrFrame(() => {
      const object = group.value
      if (!object) return
      const items: { child: Object3D; width: number }[] = []
      for (const child of object.children) {
        if (released.has(child) || hidden(child)) continue
        const width = widthOf(child)
        if (width == null) return // Not laid out yet: wait, so the arc is placed once.
        if (width > 0) items.push({ child, width })
      }
      const now = `${props.radius}|${props.spacing}|${props.height}|${props.facing}`
      const same =
        now === settings && items.length === last.length && items.every((item, i) => item.child === last[i]!.child && Math.abs(item.width - last[i]!.width) < 0.001)
      if (same) return
      settings = now
      last = items
      const r = props.radius
      const spans = items.map((i) => 2 * Math.asin(Math.min(1, i.width / 2 / r)))
      const gap = 2 * Math.asin(Math.min(1, props.spacing / 2 / r))
      const total = spans.reduce((sum, a) => sum + a, 0) + gap * Math.max(0, items.length - 1)
      let angle = -total / 2
      items.forEach(({ child }, i) => {
        const centre = angle + spans[i]! / 2
        child.position.set(Math.sin(centre) * r, props.height, -Math.cos(centre) * r)
        child.rotation.set(0, props.facing === 'center' ? -centre : 0, 0)
        angle += spans[i]! + gap
      })
      emit('arrange', items.length)
    })

    return () => h('TresGroup', { ...attrs, ref: group }, slots.default?.())
  },
})
