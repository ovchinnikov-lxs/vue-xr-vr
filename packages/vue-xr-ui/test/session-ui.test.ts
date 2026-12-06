// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, shallowRef } from 'vue'
import { Group, Matrix4, Object3D, Quaternion, Vector2, Vector3, type Mesh } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { createTestApp, mount, press } from './helpers/mount'
import { XrEnterButton } from '../src/components/XrEnterButton'
import { XrExitButton } from '../src/components/XrExitButton'
import { XrSessionMenu } from '../src/components/XrSessionMenu'
import { XrHandMenu } from '../src/components/XrHandMenu'
import { XrBillboard, XrFollow } from '../src/components/XrFollow'
import { XrAnchor } from '../src/components/XrAnchor'
import { XrPlanes } from '../src/components/XrPlanes'
import { XrPanel } from '../src/components/XrPanel'
import { createXrController } from '../src/runtime/controller'
import { XR_CONTROLLER, XR_PLANES, XR_REDUCED_MOTION, XR_VIEW, type XRStore, type XrView } from '../src/runtime/context'
import type { XrPlane } from '../src/runtime/planes'

/** A controller attached to a stand-in @pmndrs/xr store, with a session that can start and end. */
function xrApp() {
  const controller = createXrController()
  let state: Record<string, unknown> = { session: undefined, mode: null, originReferenceSpace: {}, origin: undefined }
  const subs = new Set<() => void>()
  const store = {
    getState: () => state,
    subscribe: (cb: () => void) => (subs.add(cb), () => subs.delete(cb)),
    enterVR: vi.fn(async () => start('immersive-vr')),
    enterAR: vi.fn(async () => start('immersive-ar')),
  }
  const session = Object.assign(new EventTarget(), { inputSources: [] as unknown[], end: vi.fn(async () => set({ session: undefined, mode: null })) })
  const set = (patch: Record<string, unknown>) => {
    state = { ...state, ...patch }
    subs.forEach((cb) => cb())
  }
  const start = (mode: string) => set({ session, mode })
  controller.attach(store as unknown as XRStore)
  return { controller, store, session, start, set }
}

const view = (head = new Vector3(0, 1.6, 0), dir = new Vector3(0, 0, -1)) => {
  const recenter = new Set<() => void>()
  const v: XrView & { recenter(): void; head: Vector3; dir: Vector3 } = {
    head,
    dir,
    headPosition: (t) => t.copy(head),
    headDirection: (t) => t.copy(dir),
    onRecenter: (cb) => (recenter.add(cb), () => recenter.delete(cb)),
    recenter: () => recenter.forEach((cb) => cb()),
  }
  return v
}

afterEach(() => vi.useRealTimers())

describe('XrEnterButton (DOM)', () => {
  function render(mode: string, xr = xrApp(), slot?: (p: { label: string }) => unknown) {
    const { app, mount: start } = createTestApp({ render: () => h(XrEnterButton, { mode }, slot ? { default: slot } : undefined) })
    app.provide(XR_CONTROLLER, xr.controller)
    start()
    return { xr, app }
  }

  it('shows what it will do and does it: enter VR or AR, exit in a session', async () => {
    const xr = xrApp()
    xr.controller.supported.value = { vr: true, ar: true }
    const labels: string[] = []
    render('auto', xr, (p) => (labels.push(p.label), p.label))
    expect(labels.at(-1)).toBe('Enter AR')
    await xr.controller.enterAR()
    await nextTick()
    expect(labels.at(-1)).toBe('Exit')
    const vr = xrApp()
    const vrLabels: string[] = []
    render('vr', vr, (p) => (vrLabels.push(p.label), p.label))
    expect(vrLabels.at(-1)).toBe('VR not available')
    vr.controller.supported.value = { vr: true, ar: false }
    await nextTick()
    expect(vrLabels.at(-1)).toBe('Enter VR')
    const ar = xrApp()
    const arLabels: string[] = []
    render('ar', ar, (p) => (arLabels.push(p.label), p.label))
    expect(arLabels.at(-1)).toBe('AR not available')
    const auto = xrApp()
    const autoLabels: string[] = []
    render('auto', auto, (p) => (autoLabels.push(p.label), p.label))
    expect(autoLabels.at(-1)).toBe('VR not available')
  })

  it('a click enters or exits through the controller', async () => {
    // On the real DOM renderer, so the click handler runs as in a page.
    const { createApp } = await import('vue')
    const xr = xrApp()
    xr.controller.supported.value = { vr: true, ar: true }
    const el = document.createElement('div')
    const app = createApp({ render: () => h(XrEnterButton, { mode: 'vr' }) })
    app.provide(XR_CONTROLLER, xr.controller)
    app.mount(el)
    const button = el.querySelector('button')!
    expect(button.dataset.state).toBe('ready')
    button.click()
    await new Promise((r) => setTimeout(r))
    expect(xr.store.enterVR).toHaveBeenCalled()
    await nextTick()
    expect(button.dataset.state).toBe('presenting')
    button.click()
    await new Promise((r) => setTimeout(r, 5))
    expect(xr.session.end).toHaveBeenCalled()
    const arApp = createApp({ render: () => h(XrEnterButton, { mode: 'ar' }) })
    arApp.provide(XR_CONTROLLER, xr.controller)
    const el2 = document.createElement('div')
    arApp.mount(el2)
    el2.querySelector('button')!.click()
    expect(xr.store.enterAR).toHaveBeenCalled()
  })
})

describe('XrExitButton and XrSessionMenu', () => {
  it('the exit button shows only in a session, says VR or AR, and ends it', async () => {
    const xr = xrApp()
    const onExit = vi.fn()
    const t = mount(() => h(XrPanel, null, () => [h(XrExitButton, { name: 'exit', onExit }), h(XrExitButton, { name: 'custom', label: 'Leave', block: true })]), [], [[XR_CONTROLLER, xr.controller]])
    await t.settle()
    expect(() => t.byName('exit')).toThrow()
    xr.start('immersive-ar')
    await nextTick()
    await t.settle()
    const text = (n: UikitComponent) => n.children.find((c) => c.constructor.name === 'Text')!.properties.value.text
    expect(text(t.byName('exit'))).toBe('Exit AR')
    expect(text(t.byName('custom'))).toBe('Leave')
    press(t.byName('exit'))
    expect(onExit).toHaveBeenCalled()
    await new Promise((r) => setTimeout(r, 5))
    expect(xr.session.end).toHaveBeenCalled()
  })

  async function menu(extra: Record<string, unknown> = {}, opts: { view?: XrView } = {}) {
    const xr = xrApp()
    const events: unknown[] = []
    const t = mount(
      () => h(XrSessionMenu, { onExit: () => events.push('exit'), 'onUpdate:open': (o: boolean) => events.push(o), ...extra }),
      opts.view ? [[XR_VIEW, opts.view]] : [],
      [[XR_CONTROLLER, xr.controller]],
    )
    await t.settle()
    const root = () => t.roots().find((r) => r.name === 'dialog-root')!
    const shown = () => root().properties.value.display === 'flex'
    return { xr, t, events, root, shown }
  }

  // A hand with its palm towards the head at (0, 1.6, 0).
  function hand(handedness: 'left' | 'right', facing = true) {
    const wrist = { id: `${handedness}-wrist` }
    const knuckle = { id: `${handedness}-knuckle` }
    const source = { handedness, hand: new Map([['wrist', wrist], ['middle-finger-metacarpal', knuckle]]) }
    const wristPose = facing ? new Matrix4().makeRotationX(Math.PI).setPosition(0, 1.2, 0) : new Matrix4().setPosition(0, 1.2, 0)
    const frame = {
      getPose: (s: object) => (s === wrist ? { transform: { matrix: wristPose.toArray() } } : s === knuckle ? { transform: { matrix: new Matrix4().setPosition(0, 1.2, -0.05).toArray() } } : null),
    }
    return { source, frame }
  }

  it('opens on a palm-up pinch in a session, and the buttons stay or exit', async () => {
    const m = await menu({}, { view: view() })
    m.xr.start('immersive-vr')
    await nextTick()
    const left = hand('left')
    const select = (type: string, h: ReturnType<typeof hand>) => m.xr.session.dispatchEvent(Object.assign(new Event(type), { inputSource: h.source, frame: h.frame }))
    select('selectstart', left)
    expect(m.shown()).toBe(false)
    select('selectend', left)
    await nextTick()
    await m.t.settle()
    expect(m.shown()).toBe(true)
    expect(m.events).toEqual([true])
    press(m.t.byName('session-stay'))
    expect(m.events).toEqual([true, false])
    await nextTick()
    // A palm turned away, or a controller, does nothing.
    const away = hand('left', false)
    select('selectstart', away)
    select('selectend', away)
    m.xr.session.dispatchEvent(Object.assign(new Event('selectstart'), { inputSource: { handedness: 'left' }, frame: left.frame }))
    expect(m.events).toEqual([true, false])
    select('selectstart', left)
    select('selectend', left)
    await nextTick()
    await m.t.settle()
    press(m.t.byName('session-exit'))
    expect(m.events).toEqual([true, false, true, false, 'exit'])
  })

  it('only the chosen hand, only with the gesture on; a menu left open closes with the session', async () => {
    const m = await menu({ hand: 'right' }, { view: view() })
    m.xr.start('immersive-ar')
    await nextTick()
    const fire = (type: string, h: ReturnType<typeof hand>) => m.xr.session.dispatchEvent(Object.assign(new Event(type), { inputSource: h.source, frame: h.frame }))
    const left = hand('left')
    const right = hand('right')
    fire('selectstart', left)
    fire('selectend', left)
    expect(m.events).toEqual([])
    fire('selectstart', right)
    fire('selectend', right)
    expect(m.events).toEqual([true])
    await m.xr.session.end()
    await nextTick()
    expect(m.events).toEqual([true, false])

    const off = await menu({ gesture: false, open: true, title: 'Menu', exitLabel: 'Bye' }, { view: view() })
    off.xr.start('immersive-vr')
    await nextTick()
    await off.t.settle()
    expect(off.shown()).toBe(true)
    const h = hand('left')
    off.xr.session.dispatchEvent(Object.assign(new Event('selectstart'), { inputSource: h.source, frame: h.frame }))
    off.xr.session.dispatchEvent(Object.assign(new Event('selectend'), { inputSource: h.source, frame: h.frame }))
    expect(off.events).toEqual([])
    off.t.unmount()
  })
})

describe('XrHandMenu', () => {
  function setup(handedness: 'left' | 'right' = 'left') {
    const xr = xrApp()
    const v = view()
    const events: string[] = []
    const t = mount(() => h(XrHandMenu, { hand: handedness, onOpen: () => events.push('open'), onClose: () => events.push('close') }, () => [h(XrPanel, { name: 'menu' })]), [[XR_VIEW, v]], [[XR_CONTROLLER, xr.controller]])
    const wrist = {}
    const knuckle = {}
    let wristPose = new Matrix4().makeRotationX(Math.PI).setPosition(0, 1.2, 0)
    const source = { handedness, hand: new Map([['wrist', wrist], ['middle-finger-metacarpal', knuckle]]) }
    const frame = {
      getPose: (s: object) => (s === wrist ? { transform: { matrix: wristPose.toArray() } } : s === knuckle ? { transform: { matrix: new Matrix4().setPosition(0, 1.2, -0.05).toArray() } } : null),
    } as unknown as XRFrame
    return { xr, t, events, source, frame, turn: (m: Matrix4) => (wristPose = m) }
  }

  it('appears over the palm while it faces the eyes, with a margin before it hides again', async () => {
    const s = setup()
    s.t.frame()
    expect(s.events).toEqual([])
    s.xr.start('immersive-vr')
    s.xr.session.inputSources = [s.source]
    s.t.frame(16, undefined)
    s.t.frame(16, s.frame)
    expect(s.events).toEqual(['open'])
    await nextTick()
    expect(s.t.byName('menu')).toBeTruthy()
    const group = s.t.groups()[0]!
    expect(group.position.y).toBeGreaterThan(1.2)
    // Tilted 40 degrees: inside the margin, still open.
    s.turn(new Matrix4().makeRotationX(Math.PI - (40 * Math.PI) / 180).setPosition(0, 1.2, 0))
    s.t.frame(16, s.frame)
    expect(s.events).toEqual(['open'])
    s.turn(new Matrix4().setPosition(0, 1.2, 0))
    s.t.frame(16, s.frame)
    expect(s.events).toEqual(['open', 'close'])
  })

  it('a right-hand menu sits on the other side; a lost hand closes it', async () => {
    const s = setup('right')
    s.xr.start('immersive-vr')
    s.xr.session.inputSources = [s.source]
    s.t.frame(16, s.frame)
    expect(s.events).toEqual(['open'])
    s.xr.session.inputSources = []
    s.t.frame(16, s.frame)
    expect(s.events).toEqual(['open', 'close'])
  })

  it('needs a scene', () => {
    const { app, mount: start } = createTestApp({ render: () => h(XrHandMenu) })
    app.provide(XR_CONTROLLER, xrApp().controller)
    expect(start).toThrow(/inside <XrScene>/)
  })
})

describe('XrFollow and XrBillboard', () => {
  function setup(extra: Record<string, unknown> = {}, reduced = false) {
    const xr = xrApp()
    const v = view()
    const events: string[] = []
    const t = mount(
      () => h(XrFollow, { onFollow: () => events.push('follow'), onSettle: () => events.push('settle'), ...extra }, () => null),
      [[XR_VIEW, v]],
      [[XR_CONTROLLER, xr.controller], [XR_REDUCED_MOTION, ref(reduced)]],
    )
    return { xr, v, t, events }
  }

  it('jumps in front of the viewer first, then glides back after looking away past the angle', () => {
    const s = setup({ distance: 1, height: 0 })
    const g = groups(s.t)
    s.t.frame(16)
    expect(g.position.toArray().map((n) => +n.toFixed(3))).toEqual([0, 1.6, -1])
    // A small turn: stays.
    s.v.dir.set(Math.sin(0.2), 0, -Math.cos(0.2))
    s.t.frame(16)
    expect(s.events).toEqual([])
    // A big turn: follows, glides, settles.
    s.v.dir.set(1, 0, 0)
    s.t.frame(16)
    expect(s.events).toEqual(['follow'])
    for (let i = 0; i < 200; i++) s.t.frame(50)
    expect(s.events).toEqual(['follow', 'settle'])
    expect(g.position.x).toBeCloseTo(1)
    expect(g.rotation.y).toBeCloseTo(-Math.PI / 2)
  })

  it('with reduced motion it jumps; looking straight down or inactive does nothing; a recentre snaps', () => {
    const s = setup({ face: false }, true)
    const g = groups(s.t)
    s.t.frame(16)
    s.v.dir.set(-1, 0, 0)
    s.t.frame(16)
    expect(s.events).toEqual(['follow', 'settle'])
    s.v.dir.set(0, -1, 0)
    const before = g.position.clone()
    s.t.frame(16)
    expect(g.position).toEqual(before)
    s.v.dir.set(0, 0, -1)
    s.v.recenter()
    s.t.frame(16)
    expect(g.position.z).toBeCloseTo(-0.8)
    expect(g.rotation.y).toBe(0)
    const off = setup({ active: false })
    const og = groups(off.t)
    off.t.frame(16)
    expect(og.position.toArray()).toEqual([0, 0, 0])
  })

  it('content right at the head counts as far off and follows', () => {
    const s = setup()
    const g = groups(s.t)
    s.t.frame(16)
    g.position.set(0, 1.6, 0)
    s.t.frame(16)
    expect(s.events).toEqual(['follow'])
  })

  it('a billboard turns to the viewer around y, or fully', () => {
    const v = view(new Vector3(1, 1.6, 0))
    const t = mount(() => [h(XrBillboard, null, () => null), h(XrBillboard, { axis: 'all' }, () => null)], [[XR_VIEW, v]])
    const [yOnly, all] = allGroups(t)
    t.frame(16)
    expect(yOnly!.rotation.y).toBeCloseTo(Math.PI / 2)
    expect(all!.rotation.x).not.toBe(0)
  })

  it('both need a scene', () => {
    for (const C of [XrFollow, XrBillboard]) {
      const { app, mount: start } = createTestApp({ render: () => h(C) })
      app.provide(XR_CONTROLLER, xrApp().controller)
      expect(start).toThrow(/inside <XrScene>/)
    }
  })
})

const allGroups = (t: ReturnType<typeof mount>): Group[] => t.groups()
const groups = (t: ReturnType<typeof mount>): Group => t.groups()[0]!

describe('XrAnchor', () => {
  let storage: Map<string, string>
  beforeEach(() => {
    storage = new Map()
    vi.stubGlobal('localStorage', { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v), removeItem: (k: string) => storage.delete(k) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('holds its position until placed, then stays where it was put; forget lets go', async () => {
    const xr = xrApp()
    const api = ref<{ place(at?: Vector3, r?: Quaternion): Promise<void>; forget(): Promise<void> }>()
    const events: string[] = []
    const slotSeen: boolean[] = []
    const t = mount(
      () => h(XrAnchor, { ref: api, id: 'lamp', position: [0, 1, -1], onPlace: () => events.push('place'), onForget: () => events.push('forget') }, { default: (s: { saved: boolean }) => (slotSeen.push(s.saved), null) }),
      [],
      [[XR_CONTROLLER, xr.controller]],
    )
    const g = t.groups()[0]!
    t.frame()
    expect(g.position.toArray()).toEqual([0, 1, -1])
    g.position.set(2, 0, 0)
    await api.value!.place()
    expect(events).toEqual(['place'])
    g.position.set(9, 9, 9)
    t.frame()
    expect(g.position.toArray()).toEqual([2, 0, 0])
    // Under a moved, turned parent the world pose is kept.
    const parent = new Object3D()
    parent.position.set(1, 0, 0)
    parent.rotation.y = Math.PI / 2
    parent.add(g)
    t.frame()
    g.updateWorldMatrix(true, false)
    expect(new Vector3().setFromMatrixPosition(g.matrixWorld).x).toBeCloseTo(2)
    await api.value!.place(new Vector3(0, 0, -3), new Quaternion())
    await api.value!.forget()
    expect(events).toEqual(['place', 'place', 'forget'])
    t.frame()
    expect(g.position.toArray()).toEqual([0, 1, -1])
    await nextTick()
    expect(slotSeen).toContain(true)
  })
})

describe('XrPlanes', () => {
  const plane = (label: string, changed = 1, tracked = true): XrPlane => ({
    plane: { lastChangedTime: changed } as XRPlane,
    label,
    orientation: 'horizontal',
    polygon: [new Vector2(-1, -1), new Vector2(1, -1), new Vector2(1, 1), new Vector2(-1, 1)],
    min: new Vector2(-1, -1),
    max: new Vector2(1, 1),
    matrix: new Matrix4().setPosition(0, 0.7, 0),
    center: new Vector3(),
    normal: new Vector3(0, 1, 0),
    tracked,
  })

  it('draws a fill and an outline per plane, filtered by label, rebuilt when a plane changes', async () => {
    const list = shallowRef<XrPlane[]>([])
    const release = vi.fn()
    const tracker = { planes: list, update() {}, use: () => release }
    const labels = ref<string[]>(['table'])
    const t = mount(() => h(XrPlanes, { labels: labels.value, color: '#ff0000', opacity: 0.5 }), [[XR_PLANES, tracker]])
    const group = t.primitives()[0] as Group
    const table = plane('table')
    list.value = [table, plane('wall', 1, false)]
    t.frame()
    expect(group.children).toHaveLength(2)
    const [fill] = group.children as Mesh[]
    expect((fill!.material as unknown as { opacity: number }).opacity).toBe(0.5)
    expect(fill!.matrix.elements[13]).toBeCloseTo(0.7)
    labels.value = []
    await nextTick()
    t.frame()
    expect(group.children).toHaveLength(4)
    expect(group.children.filter((c) => !c.visible)).toHaveLength(2)
    const replaced = { ...table, plane: { lastChangedTime: 2 } as XRPlane }
    list.value = [replaced]
    t.frame()
    expect(group.children).toHaveLength(2)
    ;(replaced.plane as { lastChangedTime: number }).lastChangedTime = 3
    t.frame()
    expect(group.children).toHaveLength(2)
    t.unmount()
    expect(group.children).toHaveLength(0)
    expect(release).toHaveBeenCalled()
  })
})
