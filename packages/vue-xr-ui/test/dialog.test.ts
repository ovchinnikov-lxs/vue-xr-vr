// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Mesh, MeshBasicMaterial, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme, defineTheme, pixelSizeAt } from '@vue-xr-ui/tokens'
import { fire, mount, press } from './helpers/mount'
import { XrDialog } from '../src/components/XrDialog'
import { XrButton } from '../src/components/XrButton'
import { XrText } from '../src/components/XrText'
import { XR_THEME, XR_VIEW, type XrView } from '../src/runtime/context'

const view = (head = new Vector3(0, 1.6, 0), dir = new Vector3(0, 0, -1)): XrView => ({
  headPosition: (v) => v.copy(head),
  headDirection: (v) => v.copy(dir),
  onRecenter: () => () => {},
})

async function dialogs(opts: { view?: XrView; theme?: unknown; a?: Record<string, unknown>; b?: Record<string, unknown> } = {}) {
  const a = ref(false)
  const b = ref(false)
  const reasons: string[] = []
  const provides: Array<[unknown, unknown]> = []
  if (opts.view) provides.push([XR_VIEW, opts.view])
  if (opts.theme) provides.push([XR_THEME, ref(opts.theme)])
  const t = mount(
    () => [
      h(XrDialog, { name: 'a', open: a.value, title: 'First', 'onUpdate:open': (v: boolean) => (a.value = v), onClose: (r: string) => reasons.push(`a:${r}`), ...opts.a }, {
        default: () => [h(XrButton, { name: 'inside', label: 'in' })],
        actions: () => [h(XrButton, { name: 'ok', label: 'OK' })],
      }),
      h(XrDialog, { name: 'b', open: b.value, closable: false, 'onUpdate:open': (v: boolean) => (b.value = v), onClose: (r: string) => reasons.push(`b:${r}`), ...opts.b }, {
        title: () => [h(XrText, { text: 'Custom title' })],
        default: () => [h(XrButton, { name: 'inB', label: 'b' })],
      }),
    ],
    provides,
  )
  const roots = () => t.roots().filter((r) => r.name === 'dialog-root') as UikitComponent[]
  const shells = () => t.scene.children.filter((c) => c.name === 'backdrop') as Mesh<never, MeshBasicMaterial>[]
  const openA = async () => {
    a.value = true
    await nextTick()
    await t.settle()
  }
  return { t, a, b, reasons, roots, shells, openA }
}

describe('XrDialog', () => {
  it('opens in front of the viewer at eye level, facing them, nearer than panels', async () => {
    const d = await dialogs({ view: view(new Vector3(1, 1.6, 0), new Vector3(0, -0.5, -1)) })
    await d.openA()
    const root = d.roots()[0]!
    expect(root.properties.value.display).toBe('flex')
    const distance = darkTheme.viewingDistance * 0.75
    expect(root.position.x).toBeCloseTo(1)
    expect(root.position.y).toBeCloseTo(1.6)
    expect(root.position.z).toBeCloseTo(-distance)
    expect(root.rotation.y).toBeCloseTo(0)
    expect(root.properties.value.pixelSize).toBeCloseTo(pixelSizeAt(distance))
  })

  it('looking straight down still opens it ahead; an explicit position wins', async () => {
    const d = await dialogs({ view: view(new Vector3(0, 1.6, 0), new Vector3(0, -1, 0)), a: { position: [0, 1, -2] } })
    await d.openA()
    expect(d.roots()[0]!.position.toArray()).toEqual([0, 1, -2])
    d.b.value = true
    await nextTick()
    expect(d.roots()[1]!.position.z).toBeLessThan(0)
  })

  it('without a view it sits at its position', async () => {
    const d = await dialogs({ a: { position: [0, 2, -1] } })
    await d.openA()
    expect(d.roots()[0]!.position.toArray()).toEqual([0, 2, -1])
  })

  it('dims the scene with a backdrop that fades in and closes it on a press', async () => {
    const theme = defineTheme(darkTheme, { name: 'scrim', colors: { scrim: 'rgba(0, 0, 0, 50%)' } })
    const d = await dialogs({ view: view(), theme })
    await d.openA()
    d.t.frame(1)
    const shell = d.shells()[0]!
    // Fading in over 150 ms up to the scrim's own alpha.
    expect(shell.material.opacity).toBeGreaterThan(0)
    expect(shell.material.opacity).toBeLessThan(0.5)
    d.t.frame(500)
    expect(shell.material.opacity).toBeCloseTo(0.5)
    expect(shell.position.y).toBeCloseTo(1.6)
    fire(shell, 'pointerdown', { pointerId: 1 })
    fire(shell, 'pointermove', { pointerId: 1 })
    fire(shell, 'pointerup', { pointerId: 1 })
    expect(d.reasons).toEqual(['a:backdrop'])
    await nextTick()
    d.t.frame()
    expect(d.shells()).toHaveLength(0)
  })

  it('the close button and Escape close the top dialog only; the backdrop can be kept or made inert', async () => {
    const d = await dialogs({ b: { closeOnBackdrop: false } })
    await d.openA()
    d.b.value = true
    await nextTick()
    await d.t.settle()
    d.t.frame()
    // The second dialog stacks above the first.
    expect(d.roots()[1]!.properties.value.renderOrder).toBeGreaterThan(d.roots()[0]!.properties.value.renderOrder as number)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(d.reasons).toEqual(['b:escape'])
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    press(d.t.byName('close'))
    expect(d.reasons).toEqual(['b:escape', 'a:button'])
  })

  it('a backdrop press on a dialog that keeps it does nothing; no backdrop at all draws none', async () => {
    const d = await dialogs({ a: { closeOnBackdrop: false }, b: { backdrop: false, closeOnEscape: false } })
    await d.openA()
    d.t.frame()
    const shell = d.shells()[0]!
    fire(shell, 'pointerdown', { pointerId: 1 })
    fire(shell, 'pointerup', { pointerId: 1 })
    expect(d.reasons).toEqual([])
    d.a.value = false
    d.b.value = true
    await nextTick()
    d.t.frame()
    expect(d.shells()).toHaveLength(0)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(d.reasons).toEqual([])
  })

  it('takes Tab focus into the open dialog, and a closed one cannot be closed again', async () => {
    const d = await dialogs()
    await d.openA()
    d.t.keyFocus.move(1)
    expect(['close', 'inside', 'ok']).toContain(d.t.keyFocus.current.value?.node.name)
    d.a.value = false
    await nextTick()
    press(d.t.byName('close'))
    expect(d.reasons).toEqual([])
  })

  it('reopening the lower of two dialogs puts it on top', async () => {
    const d = await dialogs()
    await d.openA()
    d.b.value = true
    await nextTick()
    d.a.value = false
    await nextTick()
    d.a.value = true
    await nextTick()
    const [a, b] = d.roots()
    expect(a!.properties.value.renderOrder as number).toBeGreaterThan(b!.properties.value.renderOrder as number)
    d.t.unmount()
  })

  it('reads plain CSS colours for the scrim too', async () => {
    const d = await dialogs({ theme: defineTheme(darkTheme, { name: 'hex', colors: { scrim: '#336699' } }) })
    await d.openA()
    d.t.frame(1000)
    expect(d.shells()[0]!.material.opacity).toBe(1)
    expect(d.shells()[0]!.material.color.getHexString()).toBe('336699')
    const rgb = await dialogs({ theme: defineTheme(darkTheme, { name: 'rgb', colors: { scrim: 'rgb(255, 0, 0)' } }) })
    await rgb.openA()
    rgb.t.frame(1000)
    expect(rgb.shells()[0]!.material.opacity).toBe(1)
    const frac = await dialogs({ theme: defineTheme(darkTheme, { name: 'f', colors: { scrim: 'rgba(0 0 0 / 0.4)' } }) })
    await frac.openA()
    frac.t.frame(1000)
    expect(frac.shells()[0]!.material.opacity).toBeCloseTo(0.4)
  })
})
