// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { Matrix4, Mesh, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { createTestApp, fire, mount, press } from './helpers/mount'
import { XrToaster } from '../src/components/XrToaster'
import { XrNotificationCenter } from '../src/components/XrNotificationCenter'
import { XrIcon } from '../src/components/XrIcon'
import { XrList } from '../src/components/XrList'
import { XrPanel } from '../src/components/XrPanel'
import { useXrNotify } from '../src/composables/useXrNotify'
import { createXrController } from '../src/runtime/controller'
import { XR_CONTROLLER, XR_VIEW, type XrView } from '../src/runtime/context'
import { createNotifier, XR_NOTIFIER, type XrNotifier } from '../src/runtime/notify'
import { CHECK_ICON } from '../src/runtime/icons'

/** A viewer at eye height looking down -z, or wherever `look` says. */
function viewer() {
  const look = new Vector3(0, 0, -1)
  const view: XrView = { headPosition: (v) => v.set(0, 1.6, 0), headDirection: (v) => v.copy(look), onRecenter: () => () => {} }
  return { view, look }
}

async function toaster(props: Record<string, unknown> = {}) {
  const notifier = createNotifier()
  const controller = createXrController()
  const { view, look } = viewer()
  const t = mount(() => h(XrToaster, { duration: 1000, ...props }), [[XR_VIEW, view], [XR_NOTIFIER, notifier]], [[XR_CONTROLLER, controller]])
  await t.settle()
  // TresJS puts the stack's primitive in XrFollow's group; the harness keeps roots in the scene.
  t.groups()[0]!.add(t.byName('toaster'))
  const run = (ms: number) => {
    for (let i = 0; i < ms / 100; i++) t.frame(100)
  }
  return { t, notifier, controller, look, run, root: () => t.byName<UikitComponent>('toaster') }
}

describe('XrToaster', () => {
  it('is hidden with no toasts and shows them, newest last', async () => {
    const s = await toaster()
    expect(s.root().properties.value.display).toBe('none')
    s.notifier.notify({ id: 'a', title: 'A' })
    s.notifier.notify({ id: 'b', title: 'B' })
    await nextTick()
    expect(s.root().properties.value.display).toBe('flex')
    const names = s.root().children.filter((c) => c.name.startsWith('toast-')).map((c) => c.name)
    expect(names).toEqual(['toast-a', 'toast-b'])
  })

  it('an info toast closes after its duration in view, and stays in the history unread', async () => {
    const s = await toaster()
    s.notifier.notify({ id: 'a', title: 'A' })
    await nextTick()
    s.run(900)
    expect(s.notifier.toasts.value).toHaveLength(1)
    s.run(200)
    expect(s.notifier.toasts.value).toHaveLength(0)
    expect(s.notifier.history.value[0]).toMatchObject({ id: 'a', read: false, toast: false })
  })

  it('out of view, with the session hidden, or hovered, the timer stops', async () => {
    // Pinned: a following stack would come back into view.
    const s = await toaster({ follow: false })
    s.t.groups()[0]!.position.set(0, 1.45, -0.75)
    s.notifier.notify({ id: 'a', title: 'A', duration: 500 })
    await nextTick()
    s.look.set(0, 0, 1)
    s.run(2000)
    expect(s.notifier.toasts.value).toHaveLength(1)
    s.look.set(0, 0, -1)
    s.controller.session.value = { visibilityState: 'visible-blurred' } as XRSession
    s.run(2000)
    expect(s.notifier.toasts.value).toHaveLength(1)
    s.controller.session.value = { visibilityState: 'visible' } as XRSession
    const card = s.t.byName<UikitComponent>('toast-a')
    fire(card, 'pointerenter', { pointerId: 7 })
    s.run(2000)
    expect(s.notifier.toasts.value).toHaveLength(1)
    fire(card, 'pointerleave', { pointerId: 7 })
    fire(card, 'pointerenter', { pointerId: undefined })
    s.run(600)
    expect(s.notifier.toasts.value).toHaveLength(0)
  })

  it('errors and toasts with an action stay; the action runs; the cross dismisses', async () => {
    const s = await toaster()
    const retry = vi.fn()
    s.notifier.notify({ id: 'e', type: 'error', title: 'Failed', text: 'Offline', action: { label: 'Retry', onPress: retry } })
    s.notifier.notify({ id: 'w', type: 'warning', title: 'Careful' })
    s.notifier.notify({ id: 's', type: 'success', title: 'Saved', persistent: true })
    await nextTick()
    s.run(5000)
    expect(s.notifier.toasts.value.map((n) => n.id)).toEqual(['e', 'w', 's'])
    press(s.t.byName<UikitComponent>('toast-e').getObjectByName('action')!)
    expect(retry).toHaveBeenCalledOnce()
    press(s.t.byName<UikitComponent>('toast-w').getObjectByName('close')!)
    expect(s.notifier.toasts.value.map((n) => n.id)).toEqual(['s'])
    expect(s.notifier.unread.value).toBe(1)
  })

  it('shows at most `max`, says how many wait, and times only the shown ones', async () => {
    const s = await toaster({ max: 2 })
    for (const id of ['a', 'b', 'c']) s.notifier.notify({ id, title: id })
    await nextTick()
    expect(s.root().children.filter((c) => c.name.startsWith('toast-')).map((c) => c.name)).toEqual(['toast-b', 'toast-c'])
    s.run(1100)
    expect(s.notifier.toasts.value.map((n) => n.id)).toEqual(['a'])
  })

  it('places the stack in the follow group, not twice', async () => {
    const s = await toaster({ follow: false, position: [1, 2, 3] })
    const group = s.t.groups()[0]!
    expect(group.position.toArray()).toEqual([1, 2, 3])
    expect(s.root().position.toArray()).toEqual([0, 0, 0])
  })

  it('needs a scene', () => {
    const app = createTestApp(defineComponent({ setup: () => () => h(XrToaster) }))
    app.app.provide(XR_CONTROLLER, createXrController())
    expect(() => app.mount()).toThrow('<XrToaster> must be placed inside <XrScene>')
  })
})

async function center(notifier: XrNotifier, onSelect = vi.fn()) {
  const t = mount(() => h(XrNotificationCenter, { name: 'center', onSelect }), [[XR_NOTIFIER, notifier]])
  await t.settle()
  return t
}

describe('XrNotificationCenter', () => {
  it('says when there is nothing, then lists newest first with the unread count', async () => {
    const notifier = createNotifier()
    const t = await center(notifier)
    expect(() => t.byName('empty')).not.toThrow()
    notifier.notify({ id: 'a', title: 'A' })
    notifier.notify({ id: 'b', title: 'B', text: 'More' })
    await nextTick()
    const list = t.byName<UikitComponent>('notifications')
    expect(list.children.filter((c) => c.name.startsWith('notification-')).map((c) => c.name)).toEqual(['notification-b', 'notification-a'])
    expect(() => t.byName('badge')).not.toThrow()
  })

  it('a press marks one read; the check marks all; the cross removes; Clear empties', async () => {
    const notifier = createNotifier()
    const onSelect = vi.fn()
    const t = await center(notifier, onSelect)
    for (const id of ['a', 'b', 'c']) notifier.notify({ id, title: id })
    await nextTick()
    press(t.byName<UikitComponent>('notification-a'))
    expect(onSelect).toHaveBeenCalledWith('a')
    expect(notifier.unread.value).toBe(2)
    press(t.byName<UikitComponent>('read-all'))
    expect(notifier.unread.value).toBe(0)
    await nextTick()
    expect(() => t.byName('badge')).toThrow()
    press(t.byName<UikitComponent>('notification-b').getObjectByName('remove')!)
    expect(notifier.history.value.map((n) => n.id)).toEqual(['c', 'a'])
    await nextTick()
    press(t.byName<UikitComponent>('clear-all'))
    expect(notifier.history.value).toEqual([])
  })

  it('keeps the action of a dismissed toast', async () => {
    const notifier = createNotifier()
    const retry = vi.fn()
    const t = await center(notifier)
    const id = notifier.notify({ type: 'error', title: 'Failed', action: { label: 'Retry', onPress: retry } })
    notifier.dismiss(id)
    await nextTick()
    press(t.byName<UikitComponent>(`notification-${id}`).getObjectByName('action')!)
    expect(retry).toHaveBeenCalledOnce()
  })
})

describe('useXrNotify', () => {
  it('outside a scene, every caller shares one page-wide queue', () => {
    let a: XrNotifier | undefined
    let b: XrNotifier | undefined
    createTestApp(defineComponent({ setup: () => ((a = useXrNotify()), () => null) })).mount()
    createTestApp(defineComponent({ setup: () => ((b = useXrNotify()), () => null) })).mount()
    expect(a).toBe(b)
  })
})

describe('XrIcon clipping', () => {
  it('clips in the world, with the root moved and turned (an icon in a list is not cut away)', async () => {
    const t = mount(() =>
      h(XrPanel, { position: [2, 1.4, -1], rotation: [0, 0.6, 0] }, () => [h(XrList, { maxHeight: 200 }, () => [h(XrIcon, { name: 'icon', icon: CHECK_ICON })])]),
    )
    await t.settle()
    const icon = t.byName<UikitComponent & { clippingPlanes: import('three').Plane[] }>('icon')
    expect(icon.children.some((c) => c instanceof Mesh)).toBe(true)
    // The icon's centre in the world, as the e2e bridge measures it.
    const root = t.roots()[0]!
    const at = new Vector3().applyMatrix4(new Matrix4().compose(root.position, root.quaternion, root.scale).multiply(icon.globalPanelMatrix.value!))
    for (const plane of icon.clippingPlanes) expect(plane.normal.dot(at) + plane.constant).toBeGreaterThan(0)
  })

  it('does not clip outside a clipping container', async () => {
    const t = mount(() => h(XrPanel, null, () => [h(XrIcon, { name: 'icon', icon: CHECK_ICON })]))
    await t.settle()
    const icon = t.byName<UikitComponent & { clippingPlanes: import('three').Plane[] }>('icon')
    expect(icon.clippingPlanes[0]!.constant).toBe(Number.MAX_SAFE_INTEGER)
  })
})
