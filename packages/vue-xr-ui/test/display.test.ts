import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, inject, nextTick, provide, ref, type VNodeChild } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme, lightTheme, pixelSizeAt } from '@vue-xr-ui/tokens'
import { createTestApp, fire, mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrBox } from '../src/components/XrBox'
import { XrText } from '../src/components/XrText'
import { XrList, XrListItem } from '../src/components/XrList'
import { XrProgress } from '../src/components/XrProgress'
import { XrThemeProvider } from '../src/components/XrThemeProvider'
import { createXrUi } from '../src/plugin'
import { useXr } from '../src/composables/useXr'
import { useXrFrame } from '../src/composables/useXrFrame'
import { useXrPlanes } from '../src/composables/useXrPlanes'
import { useXrTheme } from '../src/composables/useXrTheme'
import { mediaReducedMotion, useXrReducedMotion } from '../src/composables/useXrReducedMotion'
import { SURFACE_HOST, UIKIT_PARENT, XR_PLANES } from '../src/runtime/context'

async function inPanel(content: () => VNodeChild, provides: Array<[unknown, unknown]> = []) {
  const t = mount(() => h(XrPanel, { name: 'panel' }, () => content()), provides)
  await t.settle()
  return t
}
const p = (node: UikitComponent) => node.properties.value as Record<string, unknown>

describe('XrPanel and XrBox', () => {
  it('a root panel sizes its pixels for its viewing distance; variants pick the surface colour', async () => {
    const variant = ref<'surface' | 'raised' | 'sunken'>('raised')
    const t = mount(() => h(XrPanel, { name: 'panel', distance: 2, variant: variant.value, material: 'glass', direction: 'row', gap: 2 }, () => [h(XrBox, { name: 'box', padding: '3px', grow: 1 })]))
    await t.settle()
    const panel = t.byName<UikitComponent>('panel')
    expect(p(panel).pixelSize).toBe(pixelSizeAt(2))
    expect(p(panel).backgroundColor).toBe(darkTheme.colors.surfaceRaised)
    expect(p(panel).flexDirection).toBe('row')
    variant.value = 'sunken'
    await nextTick()
    expect(p(panel).backgroundColor).toBe(darkTheme.colors.surfaceSunken)
    const box = t.byName<UikitComponent>('box')
    expect(p(box).paddingTop).toBe(3)
  })

  it('a box can be a root of its own, and the outer panel of a window draws from both sides', async () => {
    const t = mount(() => h(XrBox, { name: 'root', distance: 1 }), [])
    await t.settle()
    expect(p(t.byName('root')).pixelSize).toBe(pixelSizeAt(1))
    // A panel directly in a surface host (window, dialog) is the plate.
    const Host = defineComponent({
      setup(_, { slots }) {
        return () => h(XrBox, { name: 'frame' }, () => [h(SurfaceProvider, null, slots)])
      },
    })
    const SurfaceProvider = defineComponent({
      setup(_, { slots }) {
        provide(SURFACE_HOST, inject(UIKIT_PARENT))
        return () => slots.default?.()
      },
    })
    const w = mount(() => h(Host, null, () => [h(XrPanel, { name: 'body' })]))
    await w.settle()
    expect(p(w.byName('body')).panelMaterialClass).toBeDefined()
  })

  it('components outside a scene throw a clear error', () => {
    expect(() => createTestApp({ render: () => h(XrBox) }).mount()).toThrow(/inside <XrScene>/)
  })
})

describe('XrText', () => {
  it('takes text from the prop or the slot, and follows slot changes', async () => {
    const word = ref('one')
    const t = await inPanel(() => [
      h(XrText, { name: 'prop', text: 42, variant: 'title', muted: true, align: 'center' }),
      h(XrText, { name: 'slot', color: '#f00' }, () => word.value),
    ])
    expect(p(t.byName('prop')).text).toBe('42')
    expect(p(t.byName('prop')).fontSize).toBe(darkTheme.typography.title.fontSize)
    expect(p(t.byName('prop')).color).toBe(darkTheme.colors.textMuted)
    expect(p(t.byName('prop')).textAlign).toBe('center')
    expect(p(t.byName('slot')).text).toBe('one')
    expect(p(t.byName('slot')).color).toBe('#f00')
    word.value = 'two'
    await nextTick()
    expect(p(t.byName('slot')).text).toBe('two')
  })
})

describe('XrList', () => {
  it('scrolls its items; an item clicks on a tap but not after a drag', async () => {
    const onClick = vi.fn()
    const t = await inPanel(() => [
      h(XrList, { name: 'list', maxHeight: 100, gap: 2 }, () => [
        h(XrListItem, { name: 'a', label: 'Alpha', description: 'first', selected: true, onClick }),
        h(XrListItem, { name: 'b', onClick }, () => [h(XrText, { text: 'custom' })]),
        h(XrListItem, { name: 'c', label: 'Off', disabled: true, onClick }),
      ]),
    ])
    expect(p(t.byName('list')).overflow).toBe('scroll')
    expect(p(t.byName('a')).backgroundColor).toBe(darkTheme.colors.secondary)
    press(t.byName('a'))
    expect(onClick).toHaveBeenCalledTimes(1)
    const b = t.byName<UikitComponent>('b')
    fire(b, 'pointerdown', { pointerId: 7 })
    fire(b, 'pointermove', { pointerId: 7, point: { x: 0, y: 0.05, z: 0, distanceTo: () => 0.05 } })
    fire(b, 'pointerup', { pointerId: 7 })
    press(t.byName('c'))
    expect(onClick).toHaveBeenCalledTimes(1)
    t.keyFocus.move(1)
    t.keyFocus.key('Enter')
    expect(onClick).toHaveBeenCalledTimes(2)
  })
})

describe('XrProgress', () => {
  it('a bar fills to value / max, clamped, and shows the percentage', async () => {
    const value = ref(30)
    const t = await inPanel(() => [h(XrProgress, { name: 'bar', value: value.value, max: 60, label: 'Upload', showValue: true })])
    expect(p(t.byName('fill')).width).toBe('50%')
    expect(p(t.byName('value')).text).toBe('50%')
    value.value = 120
    await nextTick()
    expect(p(t.byName('fill')).width).toBe('100%')
    value.value = 0
    await nextTick()
    expect(p(t.byName('fill')).display).toBe('none')
  })

  it('a zero max shows nothing filled; no header without label or value', async () => {
    const t = await inPanel(() => [h(XrProgress, { name: 'bar', value: 5, max: 0 })])
    expect(p(t.byName('fill')).display).toBe('none')
    expect(t.byName<UikitComponent>('bar').children.filter((c) => c.name !== '')).toHaveLength(1)
  })

  it('indeterminate: a segment sweeps across the track every frame', async () => {
    const t = await inPanel(() => [h(XrProgress, { name: 'bar', indeterminate: true, label: 'Loading', showValue: true, ui: { width: 200 } })])
    const fill = t.byName<UikitComponent>('fill')
    t.frame(300)
    const a = p(fill).transformTranslateX as number
    t.frame(300)
    const b = p(fill).transformTranslateX as number
    expect(b).toBeGreaterThan(a)
    expect(() => t.byName('value')).toThrow()
  })

  it('spinner: steps its ring around eight times a second', async () => {
    const t = await inPanel(() => [h(XrProgress, { name: 'spin', variant: 'spinner', size: 40, label: 'Wait' })])
    const ring = t.byName<UikitComponent>('ring')
    expect(p(ring).transformRotateZ).toBe(-0)
    t.frame(250)
    await nextTick()
    expect(p(ring).transformRotateZ).toBe(-2 * 45)
    expect(ring.children).toHaveLength(8)
  })
})

describe('XrThemeProvider and composables', () => {
  it('a provider switches the theme for its subtree only', async () => {
    const seen: string[] = []
    const Probe = defineComponent({ setup: () => (seen.push(useXrTheme().value.name), () => null) })
    const t = mount(() => [h(XrThemeProvider, { theme: lightTheme }, () => [h(Probe), h(XrPanel, { name: 'lit' })]), h(Probe)])
    await t.settle()
    expect(seen).toEqual([lightTheme.name, darkTheme.name])
    expect(p(t.byName('lit')).backgroundColor).toBe(lightTheme.colors.surface)
  })

  it('the plugin provides controller, theme and reduced motion app-wide', () => {
    let found: unknown[] = []
    const { app, mount: start } = createTestApp({
      setup() {
        found = [useXr(), useXrTheme().value.name, useXrReducedMotion().value]
        return () => null
      },
    })
    app.use(createXrUi({ theme: lightTheme, reducedMotion: true }))
    start()
    expect(found[1]).toBe(lightTheme.name)
    expect(found[2]).toBe(true)
    expect((found[0] as { isPresenting: { value: boolean } }).isPresenting.value).toBe(false)
  })

  it('composables explain where they must be used', () => {
    for (const use of [useXr, () => useXrFrame(() => {}), useXrPlanes]) {
      expect(() => createTestApp({ setup: () => (use(), () => null) }).mount()).toThrow(/\[vue-xr-ui\]/)
    }
  })

  it('useXrPlanes counts a user while mounted', async () => {
    const release = vi.fn()
    const tracker = { planes: { value: [] }, update() {}, use: vi.fn(() => release) }
    const Probe = defineComponent({ setup: () => (useXrPlanes(), () => null) })
    const t = mount(() => h(Probe), [[XR_PLANES, tracker]])
    expect(tracker.use).toHaveBeenCalled()
    t.unmount()
    expect(release).toHaveBeenCalled()
  })

  it('reduced motion follows prefers-reduced-motion when the browser has it', () => {
    const listeners: Array<(e: { matches: boolean }) => void> = []
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true, addEventListener: (_: string, cb: (e: { matches: boolean }) => void) => listeners.push(cb) }) })
    vi.resetModules()
    return import('../src/composables/useXrReducedMotion').then(({ mediaReducedMotion: fresh }) => {
      const r = fresh()
      expect(r.value).toBe(true)
      listeners[0]!({ matches: false })
      expect(r.value).toBe(false)
      expect(fresh()).toBe(r)
      vi.unstubAllGlobals()
      expect(mediaReducedMotion().value).toBe(false)
    })
  })
})
