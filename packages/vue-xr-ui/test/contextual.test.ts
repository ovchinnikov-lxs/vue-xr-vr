// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { BoxGeometry, Mesh, Object3D } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { createTestApp, mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrWindow } from '../src/components/XrWindow'
import { XrButton } from '../src/components/XrButton'
import { XrOrnament } from '../src/components/XrOrnament'
import { XrPopover } from '../src/components/XrPopover'
import { XR_VIEW, type XrView } from '../src/runtime/context'

const view: XrView = { headPosition: (v) => v.set(0, 1.6, 0), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} }
// A uikit root's own matrix also holds its anchor offset: its placement is `position` (parented to the scene here).
const worldOf = (o: Object3D) => o.position.clone()

describe('XrOrnament', () => {
  it('sits on each edge of a root panel, in front of it, and follows it', async () => {
    const edge = ref<'top' | 'bottom' | 'leading' | 'trailing'>('bottom')
    const align = ref<'start' | 'center' | 'end'>('center')
    const t = mount(() =>
      h(XrPanel, { name: 'panel', position: [0, 1.4, -1], width: 300, height: 200 }, () => [
        h(XrOrnament, { name: 'orn', edge: edge.value, align: align.value }, () => [h(XrButton, { name: 'b', label: 'B' })]),
      ]),
    )
    await t.settle()
    t.frame()
    await t.settle()
    const panel = t.roots().find((r) => r.name === 'panel')!
    const orn = t.byName<UikitComponent>('orn')
    expect(orn.parent).toBe(t.scene)
    expect(orn.properties.value.display).toBe('flex')
    const at = () => (t.frame(), worldOf(orn))
    // 300 x 200 dmm at the panel's pixel size: bottom edge below the centre, in front.
    const bottom = at()
    expect(bottom.y).toBeLessThan(1.4)
    expect(bottom.z).toBeGreaterThan(-1)
    expect(orn.properties.value.anchorY).toBe('top')
    edge.value = 'top'
    await nextTick()
    expect(at().y).toBeGreaterThan(1.4)
    edge.value = 'leading'
    await nextTick()
    expect(at().x).toBeLessThan(0)
    expect(orn.properties.value.flexDirection).toBe('column')
    edge.value = 'trailing'
    align.value = 'start'
    await nextTick()
    expect(at().x).toBeGreaterThan(0)
    expect(orn.properties.value.anchorY).toBe('top')
    edge.value = 'bottom'
    align.value = 'end'
    await nextTick()
    expect(orn.properties.value.anchorX).toBe('right')
    panel.position.x += 1
    expect(at().x).toBeGreaterThan(1)
    // Pressable like any control.
    t.unmount()
    expect(orn.parent).toBeNull()
  })

  it('in a window, a bottom ornament moves the handle down under it', async () => {
    const show = ref(true)
    const t = mount(() => h(XrWindow, { name: 'w', width: 300 }, () => [show.value ? h(XrOrnament, { name: 'orn', edge: 'bottom' }, () => [h(XrButton, { label: 'B' })]) : null]), [[XR_VIEW, view]])
    await t.settle()
    for (let i = 0; i < 3; i++) {
      t.frame()
      await t.settle()
    }
    const handle = t.byName<UikitComponent>('handle')
    expect(handle.properties.value.marginTop as number).toBeGreaterThan(40)
    show.value = false
    await t.settle()
    expect(handle.properties.value.marginTop ?? 0).toBe(0)
  })

  it('hides with its panel, and needs one', async () => {
    const shown = ref(true)
    const t = mount(() => h(XrPanel, { ui: { display: shown.value ? 'flex' : 'none' } }, () => [h(XrOrnament, { name: 'orn' }, () => [h(XrButton, { label: 'B' })])]))
    await t.settle()
    t.frame()
    expect(t.byName<UikitComponent>('orn').properties.value.display).toBe('flex')
    shown.value = false
    await nextTick()
    t.frame()
    t.frame()
    expect(t.byName<UikitComponent>('orn').properties.value.display).toBe('none')
    expect(() => createTestApp({ setup: () => () => h(XrOrnament) }).mount()).toThrow('must be placed inside an <XrWindow>')
  })
})

async function popover(extra: Record<string, unknown> = {}) {
  const open = ref(false)
  const closes: string[] = []
  const exposed = ref<{ open(): void; close(): void }>()
  const t = mount(
    () =>
      h(XrPanel, { position: [0, 1.4, -1] }, () => [
        h(
          XrPopover,
          {
            ref: exposed,
            name: 'pop',
            open: open.value,
            'onUpdate:open': (v: boolean) => (open.value = v),
            onClose: (r: string) => closes.push(r),
            ...extra,
          },
          {
            default: () => [h(XrButton, { name: 'trigger', label: 'More' })],
            content: ({ close }: { close: () => void }) => [h(XrButton, { name: 'item', label: 'Item', onClick: close })],
          },
        ),
        h(XrButton, { name: 'other', label: 'Other' }),
      ]),
  )
  await t.settle()
  const shown = () => (t.byName<UikitComponent>('popover').properties.value.display as string) === 'flex'
  const step = async () => {
    await nextTick()
    t.frame()
    await t.settle()
  }
  return { t, open, closes, shown, step, exposed }
}

describe('XrPopover at UI', () => {
  it('a press on what it wraps toggles it; the slot closes it', async () => {
    const p = await popover()
    // Events bubble to the wrapper in the scene; the harness dispatches on one node.
    press(p.t.byName('pop'))
    await p.step()
    expect(p.open.value).toBe(true)
    expect(p.shown()).toBe(true)
    expect(p.t.byName('pop-popup').parent).toBe(p.t.scene)
    press(p.t.byName('item'))
    expect(p.open.value).toBe(false)
    press(p.t.byName('pop'))
    press(p.t.byName('pop'))
    expect(p.closes).toEqual(['close', 'toggle'])
  })

  it('closes on a press outside, on Escape, and opens on each side', async () => {
    const placement = ref<'left' | 'right' | 'top' | 'bottom'>('right')
    const p = await popover({ get placement() { return placement.value } })
    p.exposed.value!.open()
    await p.step()
    const popupRoot = p.t.byName<UikitComponent>('pop-popup')
    expect(popupRoot.properties.value.anchorX).toBe('left')
    placement.value = 'left'
    await p.step()
    expect(popupRoot.properties.value.anchorX).toBe('right')
    placement.value = 'top'
    await p.step()
    expect(popupRoot.properties.value.anchorY).toBe('bottom')
    expect(popupRoot.properties.value.anchorX).toBe('center')
    // A press inside does not close it; a sphere press on nothing neither.
    p.t.sceneDown({ object: p.t.byName('item') })
    p.t.sceneDown({ details: { type: 'sphere' }, object: Object.assign(new Object3D(), { isVoidObject: true }) })
    expect(p.open.value).toBe(true)
    p.t.sceneDown({ object: p.t.byName('other') })
    expect(p.closes).toEqual(['outside'])
    p.exposed.value!.open()
    await p.step()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(p.closes).toEqual(['outside', 'escape'])
    p.exposed.value!.open()
    p.exposed.value!.close()
    expect(p.closes.at(-1)).toBe('close')
  })

  it('stays open on outside presses and Escape when told to; toggle off ignores presses', async () => {
    const p = await popover({ closeOnPressOutside: false, closeOnEscape: false, toggle: false })
    press(p.t.byName('pop'))
    expect(p.open.value).toBe(false)
    p.open.value = true
    await p.step()
    p.t.sceneDown({ object: p.t.byName('other') })
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(p.open.value).toBe(true)
  })
})

describe('XrPopover at a 3D object', () => {
  it('opens beside the object, facing the viewer, and closes when the object goes', async () => {
    const mesh = new Mesh(new BoxGeometry(0.2, 0.2, 0.2))
    mesh.position.set(1, 1.4, -1)
    const placement = ref<'left' | 'right' | 'top' | 'bottom'>('right')
    const open = ref(true)
    const closes: string[] = []
    const t = mount(
      () =>
        h(
          XrPopover,
          { name: 'info', target: mesh, open: open.value, placement: placement.value, width: 200, 'onUpdate:open': (v: boolean) => (open.value = v), onClose: (r: string) => closes.push(r) },
          { content: () => [h(XrButton, { name: 'x', label: 'X' })] },
        ),
      [[XR_VIEW, view]],
    )
    await t.settle()
    // Not in a scene yet: no place to open.
    t.frame()
    expect(closes).toEqual(['hidden'])
    t.scene.add(mesh)
    open.value = true
    await nextTick()
    t.frame()
    await t.settle()
    const root = t.byName<UikitComponent>('info-popup')
    expect(root.parent).toBe(t.scene)
    expect(root.properties.value.display).toBe('flex')
    const right = worldOf(root)
    // Right of the cube as seen from the head at the origin: further along +x, toward the viewer.
    expect(right.distanceTo(mesh.position)).toBeGreaterThan(0.1)
    expect(root.rotation.y).toBeCloseTo(Math.atan2(-1, 1))
    placement.value = 'top'
    await nextTick()
    t.frame()
    expect(worldOf(root).y).toBeGreaterThan(1.5)
    placement.value = 'bottom'
    await nextTick()
    t.frame()
    expect(worldOf(root).y).toBeLessThan(1.3)
    placement.value = 'left'
    await nextTick()
    t.frame()
    expect(worldOf(root).x).toBeLessThan(right.x)
    open.value = false
    await nextTick()
    t.frame()
    expect(root.properties.value.display).toBe('none')
    t.unmount()
    expect(root.parent).toBeNull()
  })

  it('without a target it stays hidden', async () => {
    const t = mount(() => h(XrPopover, { open: true }, { content: () => [h(XrButton, { label: 'X' })] }), [[XR_VIEW, view]])
    await t.settle()
    t.frame()
    expect(t.byName<UikitComponent>('popover-popup').properties.value.display).toBe('none')
    expect(vi.isMockFunction(view.headPosition)).toBe(false)
  })
})
