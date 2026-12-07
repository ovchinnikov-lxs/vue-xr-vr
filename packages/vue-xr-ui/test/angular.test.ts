import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Object3D, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme } from '@vue-xr-ui/tokens'
import { mount } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrButton } from '../src/components/XrButton'
import { XR_VIEW, type XrView } from '../src/runtime/context'
import { angularUnits, dmmToDegrees } from '../src/runtime/angular'

const CHECK = '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>'
const props = (node: UikitComponent) => node.properties.value as Record<string, unknown>
const deg = (rad: number) => (rad * 180) / Math.PI

/** A viewer whose head can move: the panel stays at the origin, facing +z. */
function viewer() {
  const at = new Vector3(0, 0, 1)
  const view: XrView = { headPosition: (v) => v.copy(at), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} }
  return { at, view }
}

/** Angle the node's laid-out height subtends from `eye`. */
function seen(node: UikitComponent, eye: Vector3) {
  const pos = node.getWorldPosition(new Vector3())
  // uikit scales a component's object by its laid-out size in metres.
  const metres = node.getWorldScale(new Vector3()).y
  return deg(2 * Math.atan(metres / 2 / eye.distanceTo(pos)))
}

/** A frame fits the size, the next lays it out (uikit's scale follows the layout). */
async function step(t: ReturnType<typeof mount>) {
  for (let i = 0; i < 2; i++) {
    t.frame()
    await nextTick()
  }
}

describe('XrButton angularSize', () => {
  it('keeps the same angle in view as the viewer steps back and comes closer', async () => {
    const { at, view } = viewer()
    const t = mount(() => h(XrPanel, { distance: 1 }, () => [h(XrButton, { name: 'b', icon: CHECK, angularSize: 4 })]), [[XR_VIEW, view]])
    await t.settle()
    const b = t.byName<UikitComponent>('b')
    await step(t)
    expect(seen(b, at)).toBeCloseTo(4, 0)
    const near = Number(props(b).height)
    // An icon-only button stays a circle.
    expect(props(b).width).toBe(props(b).height)

    at.set(0, 0, 3)
    await step(t)
    expect(Number(props(b).height)).toBeGreaterThan(near * 2.5)
    expect(seen(b, at)).toBeCloseTo(4, 0)

    // A sway inside the dead band changes nothing.
    const far = props(b).height
    at.set(0, 0, 3.03)
    await step(t)
    expect(props(b).height).toBe(far)
  })

  it('never goes below the minimum target, scales label, icon and padding, and stops when unset', async () => {
    const { at, view } = viewer()
    const angle = ref<number | undefined>(1)
    const t = mount(
      () => h(XrPanel, { distance: 1 }, () => [h(XrButton, { name: 'b', icon: CHECK, label: 'Save', angularSize: angle.value })]),
      [[XR_VIEW, view]],
    )
    await t.settle()
    const b = t.byName<UikitComponent>('b')
    const label = () => b.children.find((c) => c.constructor.name === 'Text') as UikitComponent
    const icon = () => b.children.find((c) => c.constructor.name === 'Content') as UikitComponent
    await step(t)
    // 1° is too small to hit: clamped to minTarget's angle, which at the reading distance is minTarget dmm.
    expect(Number(props(b).height)).toBeCloseTo(darkTheme.interaction.minTarget, 0)

    angle.value = 6
    await nextTick()
    at.set(0, 0, 2)
    await step(t)
    const k = Number(props(b).height) / 56
    expect(k).toBeGreaterThan(3)
    expect(Number(props(label()).fontSize)).toBeCloseTo(darkTheme.typography.label.fontSize * k, 1)
    expect(Number(props(icon()).height)).toBeCloseTo(24 * k, 1)
    expect(Number(props(b).paddingLeft)).toBeCloseTo(darkTheme.space[5] * k, 1)

    angle.value = undefined
    await nextTick()
    await step(t)
    expect(props(b).height).toBe(56)
    expect(props(label()).fontSize).toBe(darkTheme.typography.label.fontSize)
  })

  it('without a viewer it keeps its fixed size', async () => {
    const t = mount(() => h(XrPanel, null, () => [h(XrButton, { name: 'b', icon: CHECK, angularSize: 10 })]))
    await t.settle()
    t.frame()
    expect(props(t.byName<UikitComponent>('b')).height).toBe(56)
  })
})

describe('angularUnits', () => {
  it('accounts for the root pixel size, world scale and the minimum angle', () => {
    const node = Object.assign(new Object3D(), { properties: { value: { pixelSize: 0.002 } } })
    const parent = new Object3D()
    parent.add(node)
    const eye = new Vector3(0, 0, 2)
    const plain = angularUnits(node, eye, 5, 0)
    expect(plain * 0.002).toBeCloseTo(2 * 2 * Math.tan((5 * Math.PI) / 360), 6)
    parent.scale.setScalar(2)
    expect(angularUnits(node, eye, 5, 0)).toBeCloseTo(plain / 2, 6)
    expect(angularUnits(node, eye, 1, 5)).toBeCloseTo(plain / 2, 6)
    // No uikit properties: uikit's default pixel size.
    expect(angularUnits(new Object3D(), new Vector3(0, 0, 1), 5, 0)).toBeGreaterThan(0)
    expect(dmmToDegrees(48)).toBeCloseTo(2.75, 2)
  })
})
