import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three'
import { createXrAnchor } from '../src/runtime/anchors'
import type { XRStore, XrController } from '../src/runtime/context'

const STORAGE = 'vue-xr-ui:anchors'
const ORPHANS = 'vue-xr-ui:anchors:orphans'
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0))
}

class MemoryStorage {
  data = new Map<string, string>()
  blocked = false
  getItem(k: string) {
    if (this.blocked) throw new Error('blocked')
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (this.blocked) throw new Error('blocked')
    this.data.set(k, v)
  }
  removeItem(k: string) {
    if (this.blocked) throw new Error('blocked')
    this.data.delete(k)
  }
}

let storage: MemoryStorage
beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('XRRigidTransform', class {
    constructor(public position: DOMPointInit, public orientation: DOMPointInit) {}
  })
})
afterEach(() => vi.unstubAllGlobals())

const stored = () => JSON.parse(storage.data.get(STORAGE) ?? '{}')

/** A session with persistent anchors, recording what was asked. */
function fakeSession(opts: { persistent?: boolean; handle?: string | null; restoreFails?: boolean } = {}) {
  const deleted: string[] = []
  const restoreCalls: string[] = []
  const anchors: Array<{ anchorSpace: object; delete: ReturnType<typeof vi.fn>; requestPersistentHandle?: () => Promise<string> }> = []
  const makeAnchor = () => {
    const a = {
      anchorSpace: {},
      delete: vi.fn(),
      ...(opts.handle !== null ? { requestPersistentHandle: async () => opts.handle ?? `h${anchors.length}` } : {}),
    }
    anchors.push(a)
    return a
  }
  const session = {
    ...(opts.persistent === false
      ? {}
      : {
          deletePersistentAnchor: vi.fn(async (h: string) => void deleted.push(h)),
          restorePersistentAnchor: vi.fn(async (h: string) => {
            restoreCalls.push(h)
            if (opts.restoreFails) throw new Error('unknown')
            return makeAnchor()
          }),
        }),
  }
  return { session, deleted, restoreCalls, anchors, makeAnchor }
}

function setup(id = ref('panel')) {
  const origin = new Object3D()
  const poses = new Map<object, Matrix4>()
  const state = { origin, originReferenceSpace: {} }
  const xr = {
    session: shallowRef<XRSession>(),
    store: shallowRef({ getState: () => state } as unknown as XRStore),
  } as unknown as XrController
  const scope = effectScope()
  const handle = scope.run(() => createXrAnchor(xr, () => id.value))!
  const frame = (createAnchor?: (t: unknown, s: unknown) => Promise<unknown>) =>
    ({
      getPose: (s: object) => (poses.has(s) ? { transform: { matrix: poses.get(s)!.toArray() } } : null),
      ...(createAnchor ? { createAnchor } : {}),
    }) as unknown as XRFrame
  return { xr, handle, frame, poses, origin, scope, id }
}

const here = new Vector3(1, 1.5, -2)
const facing = new Quaternion()

describe('createXrAnchor outside a session', () => {
  it('saves the pose in the floor space and keeps it across a reload', async () => {
    const a = setup()
    a.origin.position.set(0, 0, -1)
    expect(a.handle.saved.value).toBe(false)
    await a.handle.place(here, facing)
    expect(a.handle.saved.value).toBe(true)
    expect(stored().panel.pose).toHaveLength(16)
    // Stored relative to the origin.
    expect(stored().panel.pose[14]).toBeCloseTo(-1)
    a.handle.update(undefined)
    expect(a.handle.anchored.value).toBe(true)
    expect(new Vector3().setFromMatrixPosition(a.handle.matrix).toArray()).toEqual([1, 1.5, -2])

    const again = setup()
    expect(again.handle.saved.value).toBe(true)
    again.handle.update(undefined)
    expect(again.handle.anchored.value).toBe(true)
  })

  it('without an origin object stores and returns the world pose as is', async () => {
    const a = setup()
    ;(a.xr.store as { value: unknown }).value = undefined
    await a.handle.place(here, facing)
    a.handle.update(undefined)
    expect(new Vector3().setFromMatrixPosition(a.handle.matrix).z).toBe(-2)
  })

  it('is not anchored with nothing saved, and forget drops what was', async () => {
    const a = setup()
    a.handle.update(undefined)
    expect(a.handle.anchored.value).toBe(false)
    await a.handle.place(here, facing)
    await a.handle.forget()
    expect(a.handle.saved.value).toBe(false)
    expect(a.handle.anchored.value).toBe(false)
    expect(stored().panel).toBeUndefined()
  })

  it('two handles on one id see each other place and forget', async () => {
    const a = setup()
    const b = setup()
    await a.handle.place(here, facing)
    expect(b.handle.saved.value).toBe(true)
    await b.handle.forget()
    expect(a.handle.saved.value).toBe(false)
  })

  it('follows a changed id', async () => {
    const id = ref('one')
    const a = setup(id)
    await a.handle.place(here, facing)
    id.value = 'two'
    await nextTick()
    expect(a.handle.saved.value).toBe(false)
    id.value = 'one'
    await nextTick()
    expect(a.handle.saved.value).toBe(true)
  })

  it('works, unsaved, when storage is blocked', async () => {
    storage.blocked = true
    const a = setup()
    await a.handle.place(here, facing)
    a.handle.update(undefined)
    expect(a.handle.anchored.value).toBe(true)
    await a.handle.forget()
  })

  it('a replaced persistent handle is remembered as an orphan, and deleted in the next session', async () => {
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'old', pose: new Matrix4().toArray() } }))
    const a = setup()
    await a.handle.place(here, facing)
    expect(JSON.parse(storage.data.get(ORPHANS)!)).toEqual(['old'])
    // Forgetting another one adds it once.
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'older' } }))
    const b = setup()
    await b.handle.forget()
    await b.handle.forget()
    expect(JSON.parse(storage.data.get(ORPHANS)!)).toEqual(['old', 'older'])
    // The same handle replaced twice (two pages, or a stale tab) is listed once.
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'old' } }))
    await setup().handle.place(here, facing)
    expect(JSON.parse(storage.data.get(ORPHANS)!)).toEqual(['old', 'older'])

    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await flush()
    expect(s.deleted).toEqual(['old', 'older'])
    expect(storage.data.has(ORPHANS)).toBe(false)
  })
})

describe('createXrAnchor in a session', () => {
  it('creates a headset anchor on the next frame, stores its persistent handle and follows it', async () => {
    const a = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await a.handle.place(here, facing)
    // No XRFrame (window rAF tick in a session): keeps last pose, no anchor yet.
    a.handle.update(undefined)
    expect(a.handle.anchored.value).toBe(false)
    const createAnchor = vi.fn(async () => s.makeAnchor())
    a.handle.update(a.frame(createAnchor))
    expect(createAnchor).toHaveBeenCalledTimes(1)
    const [transform] = createAnchor.mock.calls[0] as unknown as [{ position: DOMPointInit }]
    expect(transform.position).toMatchObject({ x: 1, y: 1.5, z: -2 })
    // Until the anchor resolves, the stored pose stands in.
    expect(a.handle.anchored.value).toBe(true)
    await flush()
    expect(stored().panel.handle).toBe('h1')
    a.poses.set(s.anchors[0]!.anchorSpace, new Matrix4().makeTranslation(5, 0, 0))
    a.handle.update(a.frame())
    expect(new Vector3().setFromMatrixPosition(a.handle.matrix).x).toBe(5)
  })

  it('restores the saved handle when a session starts, once for every handle on the id', async () => {
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'saved' } }))
    const a = setup()
    const b = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    b.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await flush()
    expect(s.restoreCalls).toEqual(['saved'])
    a.poses.set(s.anchors[0]!.anchorSpace, new Matrix4().makeTranslation(0, 2, 0))
    a.handle.update(a.frame())
    expect(a.handle.anchored.value).toBe(true)
    expect(a.handle.matrix.elements[13]).toBe(2)
  })

  it('a handle the headset does not know falls back to the saved pose', async () => {
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'gone', pose: new Matrix4().makeTranslation(0, 0, -3).toArray() } }))
    const a = setup()
    const s = fakeSession({ restoreFails: true })
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await flush()
    a.handle.update(a.frame())
    expect(a.handle.anchored.value).toBe(true)
    expect(a.handle.matrix.elements[14]).toBe(-3)
  })

  it('replacing in a session deletes the old persistent anchor; forget deletes the current one', async () => {
    storage.data.set(STORAGE, JSON.stringify({ panel: { handle: 'old' } }))
    const a = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await flush()
    await a.handle.place(here, facing)
    await flush()
    expect(s.deleted).toContain('old')
    a.handle.update(a.frame(async () => s.makeAnchor()))
    await flush()
    const handle = stored().panel.handle
    await a.handle.forget()
    expect(s.deleted).toContain(handle)
    expect(s.anchors.at(-1)!.delete).toHaveBeenCalled()
  })

  it('an anchor that arrives after the place was replaced is deleted, and so is its late handle', async () => {
    const a = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await a.handle.place(here, facing)
    let resolve!: (v: unknown) => void
    a.handle.update(a.frame(() => new Promise((r) => (resolve = r))))
    await a.handle.place(new Vector3(), facing)
    const late = s.makeAnchor()
    resolve(late)
    await flush()
    expect(late.delete).toHaveBeenCalled()

    // Replaced while the persistent handle was coming.
    const b = setup(ref('b'))
    b.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await b.handle.place(here, facing)
    let giveHandle!: (h: string) => void
    const slow = { anchorSpace: {}, delete: vi.fn(), requestPersistentHandle: () => new Promise<string>((r) => (giveHandle = r)) }
    b.handle.update(b.frame(async () => slow))
    await flush()
    await b.handle.place(new Vector3(), facing)
    giveHandle('lost')
    await flush()
    expect(s.deleted).toContain('lost')
  })

  it('without anchor support, or with createAnchor throwing, the pose is all there is', async () => {
    const a = setup()
    const s = fakeSession({ persistent: false, handle: null })
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await a.handle.place(here, facing)
    a.handle.update(a.frame())
    expect(a.handle.anchored.value).toBe(true)
    await a.handle.place(here, facing)
    a.handle.update(a.frame(() => {
      throw new Error('not supported')
    }))
    expect(a.handle.anchored.value).toBe(true)
    // An anchor without a persistent handle still works for this session.
    await a.handle.place(here, facing)
    a.handle.update(a.frame(async () => s.makeAnchor()))
    await flush()
    expect(stored().panel.handle).toBeUndefined()
  })

  it('an anchor deleted under it (through another handle) falls back to the pose', async () => {
    const a = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await a.handle.place(here, facing)
    a.handle.update(a.frame(async () => s.makeAnchor()))
    await flush()
    const broken = { getPose: () => { throw new Error('deleted') } } as unknown as XRFrame
    a.handle.update(broken)
    expect(a.handle.anchored.value).toBe(true)
    expect(new Vector3().setFromMatrixPosition(a.handle.matrix).x).toBe(1)
  })

  it('ending the session un-anchors until the next frame decides', async () => {
    const a = setup()
    const s = fakeSession()
    a.xr.session.value = s.session as unknown as XRSession
    await nextTick()
    await a.handle.place(here, facing)
    a.handle.update(a.frame())
    expect(a.handle.anchored.value).toBe(true)
    a.xr.session.value = undefined
    await nextTick()
    expect(a.handle.anchored.value).toBe(false)
    a.scope.stop()
  })
})
