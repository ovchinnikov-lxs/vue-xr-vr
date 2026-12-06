import { computed, shallowRef, type ComputedRef, type InjectionKey } from 'vue'
import { Vector3 } from 'three'
import type { XrView } from './context'

type Vec3 = [number, number, number]

/** What a window tells the workspace about itself (XrWindow registers one). */
export interface WorkspaceWindow {
  /** Its `name`, under which layouts save it. Unnamed windows are arranged but not saved. */
  name(): string | undefined
  open(): boolean
  setOpen(open: boolean): void
  /** World centre and yaw (radians) now. */
  placement(): { position: Vector3; yaw: number }
  /** Width and height in metres, once laid out. */
  size(): [number, number] | undefined
  /** Moves it (world space, facing `yaw`), as if the user had put it there. */
  place(position: Vector3, yaw: number): void
}

/** One window, as `useXrWorkspace().windows` lists it. */
export interface XrWorkspaceWindow {
  name: string | undefined
  open: boolean
  active: boolean
}

/** Where `recenter` and new windows go, around the viewer. */
export interface XrArrangeOptions {
  /** Distance from the viewer's head, in metres. Default 1.1. */
  distance?: number
  /** Height of the window centres relative to the eyes, in metres. Default -0.1. */
  height?: number
  /** Space between neighbours, in metres. Default 0.05. */
  gap?: number
}

/** What `useXrWorkspace()` returns: the windows of the scene, together. */
export interface XrWorkspace {
  /** Every window in the scene, in the order they appeared. */
  readonly windows: ComputedRef<readonly XrWorkspaceWindow[]>
  /** The name of the window used last (pressed, carried, opened), if it has one. */
  readonly active: ComputedRef<string | undefined>
  /** Makes a window the active one. */
  activate(name: string): void
  /** Opens or closes a window by name (its `v-model:open` follows). */
  setOpen(name: string, open: boolean): void
  /** Brings every open window back in an arc in front of the viewer, left to right as they were. */
  recenter(options?: XrArrangeOptions): void
  /** Saves where every named window is, and whether it is open, under `name` (localStorage). */
  layout(name: string): void
  /** Puts the named windows back where `layout(name)` saved them. False if nothing is saved. */
  restore(name: string): boolean
  /** Drops a saved layout. */
  forget(name: string): void
}

/** The internal side, used by XrWindow. */
export interface WorkspaceRegistry {
  readonly api: XrWorkspace
  register(window: WorkspaceWindow): () => void
  activate(window: WorkspaceWindow): void
  isActive(window: WorkspaceWindow): boolean
  /** More than one window is open: an inactive one dims. */
  readonly crowded: ComputedRef<boolean>
  /** A free place in front of the viewer for a window of this size, not covering the open ones. */
  freeSpot(window: WorkspaceWindow, size: [number, number], options?: XrArrangeOptions): { position: Vector3; yaw: number } | undefined
  /** Bumps when a window opens, closes or moves: re-read `open()` and placements. */
  touch(): void
}

const KEY = 'vue-xr-ui:workspace:'
const head = new Vector3()
const forward = new Vector3()

/** Angle around the viewer, 0 straight ahead along `a0`, positive to the right. */
const angleOf = (p: Vector3, eye: Vector3) => Math.atan2(p.x - eye.x, -(p.z - eye.z))

export function createWorkspace(view: XrView | undefined): WorkspaceRegistry {
  const list = shallowRef<readonly WorkspaceWindow[]>([])
  const activeWindow = shallowRef<WorkspaceWindow>()
  const version = shallowRef(0)
  const touch = () => (version.value++, undefined)
  const find = (name: string) => list.value.find((w) => w.name() === name)

  const windows = computed(() => {
    void version.value
    return list.value.map((w) => ({ name: w.name(), open: w.open(), active: w === activeWindow.value }))
  })
  const crowded = computed(() => {
    void version.value
    return list.value.filter((w) => w.open()).length > 1
  })

  const viewer = () => {
    if (!view) return undefined
    view.headPosition(head)
    view.headDirection(forward)
    forward.y = 0
    if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1)
    forward.normalize()
    return { eye: head, a0: Math.atan2(forward.x, -forward.z) }
  }
  const at = (eye: Vector3, angle: number, distance: number, height: number) =>
    new Vector3(eye.x + Math.sin(angle) * distance, eye.y + height, eye.z - Math.cos(angle) * distance)
  const facing = (eye: Vector3, p: Vector3) => Math.atan2(eye.x - p.x, eye.z - p.z)

  const storage = () => (typeof localStorage === 'undefined' ? undefined : localStorage)

  const api: XrWorkspace = {
    windows,
    active: computed(() => {
      void version.value
      return activeWindow.value?.name()
    }),
    activate(name) {
      const w = find(name)
      if (w) registry.activate(w)
    },
    setOpen(name, open) {
      find(name)?.setOpen(open)
    },
    recenter(options = {}) {
      const v = viewer()
      if (!v) return
      const distance = options.distance ?? 1.1
      const gap = options.gap ?? 0.05
      const open = list.value.filter((w) => w.open() && w.size())
      // Left to right as they are now, around the viewer.
      const sorted = open
        .map((w) => {
          const angle = angleOf(w.placement().position, v.eye) - v.a0
          return { w, angle: Math.atan2(Math.sin(angle), Math.cos(angle)), width: w.size()![0] }
        })
        .sort((a, b) => a.angle - b.angle)
      const spans = sorted.map((s) => 2 * Math.atan(s.width / 2 / distance))
      const gapAngle = 2 * Math.atan(gap / 2 / distance)
      const total = spans.reduce((sum, a) => sum + a, 0) + gapAngle * Math.max(0, sorted.length - 1)
      let angle = v.a0 - total / 2
      sorted.forEach((s, i) => {
        const center = angle + spans[i]! / 2
        const p = at(v.eye, center, distance, options.height ?? -0.1)
        s.w.place(p, facing(v.eye, p))
        angle += spans[i]! + gapAngle
      })
      touch()
    },
    layout(name) {
      const saved: Record<string, { position: Vec3; yaw: number; open: boolean }> = {}
      for (const w of list.value) {
        const id = w.name()
        if (!id) continue
        const { position, yaw } = w.placement()
        saved[id] = { position: [position.x, position.y, position.z], yaw, open: w.open() }
      }
      try {
        storage()?.setItem(KEY + name, JSON.stringify(saved))
      } catch {
        // Private mode or full: the layout is not kept.
      }
    },
    restore(name) {
      let saved: Record<string, { position: Vec3; yaw: number; open: boolean }> | null = null
      try {
        saved = JSON.parse(storage()?.getItem(KEY + name) ?? 'null')
      } catch {
        saved = null
      }
      if (!saved || typeof saved !== 'object') return false
      for (const w of list.value) {
        const entry = w.name() != null ? saved[w.name()!] : undefined
        // Saved by another version, or edited by hand: skip what does not fit.
        if (!entry || !Array.isArray(entry.position) || entry.position.length !== 3 || !entry.position.every(Number.isFinite) || !Number.isFinite(entry.yaw)) continue
        w.setOpen(entry.open !== false)
        w.place(new Vector3(...entry.position), entry.yaw)
      }
      touch()
      return true
    },
    forget(name) {
      try {
        storage()?.removeItem(KEY + name)
      } catch {
        // Nothing to drop.
      }
    },
  }

  const registry: WorkspaceRegistry = {
    api,
    crowded,
    touch,
    register(window) {
      list.value = [...list.value, window]
      if (window.open()) activeWindow.value = window
      return () => {
        list.value = list.value.filter((w) => w !== window)
        if (activeWindow.value === window) activeWindow.value = [...list.value].reverse().find((w) => w.open())
      }
    },
    activate(window) {
      if (activeWindow.value === window) return
      activeWindow.value = window
      touch()
    },
    isActive: (window) => {
      void version.value
      return activeWindow.value === window
    },
    freeSpot(window, size, options = {}) {
      const v = viewer()
      if (!v) return undefined
      const distance = options.distance ?? 1.1
      const height = options.height ?? -0.1
      const gapAngle = 2 * Math.atan((options.gap ?? 0.05) / 2 / distance)
      const half = Math.atan(size[0] / 2 / distance)
      const y = v.eye.y + height
      const others = list.value
        .filter((w) => w !== window && w.open() && w.size())
        .map((w) => {
          const { position } = w.placement()
          const [width, tall] = w.size()!
          const d = Math.max(0.1, Math.hypot(position.x - v.eye.x, position.z - v.eye.z))
          return { angle: angleOf(position, v.eye), half: Math.atan(width / 2 / d), bottom: position.y - tall / 2, top: position.y + tall / 2 }
        })
      const covers = (angle: number) =>
        others.some((o) => {
          const da = Math.abs(Math.atan2(Math.sin(angle - o.angle), Math.cos(angle - o.angle)))
          return da < half + o.half + gapAngle && y - size[1] / 2 < o.top && y + size[1] / 2 > o.bottom
        })
      // Straight ahead if free, else the nearest free place to either side.
      const step = Math.PI / 36
      for (let i = 0; i <= 30; i++) {
        for (const sign of i === 0 ? [1] : [1, -1]) {
          const angle = v.a0 + sign * i * step
          if (covers(angle)) continue
          const p = at(v.eye, angle, distance, height)
          return { position: p, yaw: facing(v.eye, p) }
        }
      }
      const p = at(v.eye, v.a0, distance, height)
      return { position: p, yaw: facing(v.eye, p) }
    },
  }
  return registry
}

export const XR_WORKSPACE: InjectionKey<WorkspaceRegistry> = Symbol('vue-xr-ui:workspace')
