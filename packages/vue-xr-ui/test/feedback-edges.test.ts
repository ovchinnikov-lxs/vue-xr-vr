// @vitest-environment happy-dom
// Edge cases of the components added for the 1.0 post feedback (#76-#79):
// theme fallbacks, a hidden page, window visuals and workspace corners,
// ornament alignment, popover v-model.
import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Object3D, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme } from '@vue-xr-ui/tokens'
import { mount, press } from './helpers/mount'
import { XrToaster, notificationLook } from '../src/components/XrToaster'
import { XrWindow } from '../src/components/XrWindow'
import { XrOrnament } from '../src/components/XrOrnament'
import { XrPopover } from '../src/components/XrPopover'
import { XrPanel } from '../src/components/XrPanel'
import { XrButton } from '../src/components/XrButton'
import { createXrController } from '../src/runtime/controller'
import { XR_CONTROLLER, XR_VIEW, type XrView } from '../src/runtime/context'
import { createNotifier, XR_NOTIFIER } from '../src/runtime/notify'
import { createWorkspace, XR_WORKSPACE } from '../src/runtime/workspace'

const view: XrView = { headPosition: (v) => v.set(0, 1.6, 0), headDirection: (v) => v.set(0, 0, -1), onRecenter: () => () => {} }
const find = (root: Object3D, name: string): Object3D | undefined => (root.name === name ? root : root.children.map((c) => find(c, name)).find(Boolean))

describe('notificationLook', () => {
  it('falls back to primary and danger when a theme has no success or warning colour', () => {
    const theme = { ...darkTheme, colors: { ...darkTheme.colors, success: undefined, warning: undefined } }
    expect(notificationLook(theme, 'success').color).toBe(darkTheme.colors.primary)
    expect(notificationLook(theme, 'warning').color).toBe(darkTheme.colors.danger)
    expect(notificationLook(darkTheme, 'success').color).toBe(darkTheme.colors.success)
    expect(notificationLook(darkTheme, 'info').icon).not.toBe(notificationLook(darkTheme, 'error').icon)
  })
})

describe('XrToaster on a hidden page', () => {
  afterEach(() => {
    delete (document as { visibilityState?: string }).visibilityState
  })

  it('does not count time while the browser tab is hidden', async () => {
    const notifier = createNotifier()
    const t = mount(() => h(XrToaster, { duration: 500 }), [[XR_VIEW, view], [XR_NOTIFIER, notifier]], [[XR_CONTROLLER, createXrController()]])
    await t.settle()
    t.groups()[0]!.add(t.byName('toaster'))
    notifier.notify({ id: 'a', title: 'A' })
    await nextTick()
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    for (let i = 0; i < 20; i++) t.frame(100)
    expect(notifier.toasts.value).toHaveLength(1)
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    for (let i = 0; i < 6; i++) t.frame(100)
    expect(notifier.toasts.value).toHaveLength(0)
    t.unmount()
  })
})

describe('XrWindow in a workspace', () => {
  function windows(extra: Record<string, unknown> = {}) {
    const registry = createWorkspace(view)
    const t = mount(
      () => [
        h(XrWindow, { name: 'a', closable: true, position: [-0.5, 1.4, -1], width: 200 }, () => 'A'),
        h(XrWindow, { closable: true, position: [0.5, 1.4, -1], width: 200, ...extra }, () => [h(XrOrnament, { name: 'orn', edge: 'bottom' }, () => [h(XrButton, { label: 'B' })])]),
      ],
      [
        [XR_VIEW, view],
        [XR_WORKSPACE, registry],
      ],
    )
    return { t, registry }
  }

  it('carrying a window by its handle makes it active and draws the bar as held', async () => {
    const { t, registry } = windows()
    await t.settle()
    const [a] = t.roots()
    const handle = find(a!, 'handle') as UikitComponent
    // The unnamed second window mounted last: it is active.
    expect(registry.api.active.value).toBeUndefined()
    const bar = handle.children[0] as UikitComponent
    expect(bar.properties.value.width).toBe(96)
    handle.dispatchEvent({ type: 'pointerdown', pointerId: 4, point: new Vector3(-0.5, 1.2, -1), object: { setPointerCapture() {} } } as never)
    await nextTick()
    expect(registry.api.active.value).toBe('a')
    expect(bar.properties.value.width).toBe(120)
    expect(handle.properties.value.cursor).toBe('grabbing')
    handle.dispatchEvent({ type: 'pointerup', pointerId: 4, point: new Vector3(-0.5, 1.2, -1) } as never)
    await nextTick()
    expect(bar.properties.value.width).toBe(96)
    t.unmount()
  })

  it('with a close button, a bottom ornament pushes the whole bar down', async () => {
    const { t } = windows()
    await t.settle()
    for (let i = 0; i < 3; i++) {
      t.frame()
      await t.settle()
    }
    const second = t.roots()[1]!
    const close = find(second, 'close') as UikitComponent
    const row = close.parentContainer.value!
    expect(row.properties.value.marginTop as number).toBeGreaterThan(40)
    expect((find(second, 'handle') as UikitComponent).properties.value.marginTop ?? 0).toBe(0)
    t.unmount()
  })

  it('an unnamed window is arranged but not saved; a saved closed window closes on restore', async () => {
    localStorage.clear()
    const { t, registry } = windows()
    await t.settle()
    expect(registry.api.windows.value.map((w) => w.name)).toEqual(['a', undefined])
    registry.api.setOpen('a', false)
    registry.api.layout('x')
    expect(Object.keys(JSON.parse(localStorage.getItem('vue-xr-ui:workspace:x')!))).toEqual(['a'])
    registry.api.setOpen('a', true)
    await nextTick()
    expect(t.roots()[0]!.properties.value.display).toBe('flex')
    expect(registry.api.restore('x')).toBe(true)
    await nextTick()
    expect(t.roots()[0]!.properties.value.display).toBe('none')
    t.unmount()
  })

  it('a lone window without a position keeps its default place when it opens', async () => {
    const open = ref(false)
    const registry = createWorkspace(view)
    const t = mount(() => h(XrWindow, { name: 'solo', open: open.value, width: 200 }, () => 'S'), [
      [XR_VIEW, view],
      [XR_WORKSPACE, registry],
    ])
    await t.settle()
    open.value = true
    await t.settle()
    t.frame()
    expect(t.roots()[0]!.position.toArray()).toEqual([0, 1.4, -1])
    t.unmount()
  })
})

describe('XrOrnament alignment on the sides', () => {
  it('anchors to the start or end of a left or right edge', async () => {
    const edge = ref<'left' | 'right'>('left')
    const align = ref<'start' | 'center' | 'end'>('start')
    const t = mount(() =>
      h(XrPanel, { name: 'panel', position: [0, 1.4, -1], width: 300, height: 200 }, () => [
        h(XrOrnament, { name: 'orn', edge: edge.value, align: align.value }, () => [h(XrButton, { label: 'B' })]),
      ]),
    )
    await t.settle()
    const orn = () => t.byName<UikitComponent>('orn').properties.value
    expect([orn().anchorX, orn().anchorY]).toEqual(['right', 'top'])
    align.value = 'end'
    await nextTick()
    expect(orn().anchorY).toBe('bottom')
    edge.value = 'right'
    align.value = 'center'
    await nextTick()
    expect([orn().anchorX, orn().anchorY]).toEqual(['left', 'center'])
    t.unmount()
  })
})

describe('XrPopover v-model', () => {
  it('setting the same value again changes nothing; the exposed open/close drive it', async () => {
    const open = ref(false)
    const updates: boolean[] = []
    const api = ref<{ open(): void; close(): void }>()
    const t = mount(() =>
      h(XrPanel, { position: [0, 1.4, -1] }, () => [
        h(
          XrPopover,
          { ref: api, name: 'pop', open: open.value, 'onUpdate:open': (v: boolean) => (updates.push(v), (open.value = v)) },
          { default: () => h(XrButton, { label: 'More' }), content: () => h(XrButton, { name: 'item', label: 'Item' }) },
        ),
      ]),
    )
    await t.settle()
    api.value!.close()
    expect(updates).toEqual([])
    api.value!.open()
    await nextTick()
    expect(updates).toEqual([true])
    api.value!.open()
    expect(updates).toEqual([true])
    api.value!.close()
    expect(updates).toEqual([true, false])
    press(t.byName('pop'))
    expect(updates).toEqual([true, false, true])
    t.unmount()
  })
})
