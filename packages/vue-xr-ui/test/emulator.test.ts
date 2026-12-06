import { afterEach, describe, expect, it, vi } from 'vitest'
import { createXrEmulator } from '../src/emulator'
import type { XRStore } from '../src/runtime/context'

// IWER and its rooms are several MB of browser code; stand-ins record what
// the emulator entry asks of them (the e2e suite runs the real ones).
const iwer = vi.hoisted(() => ({ devices: [] as Array<Record<string, unknown>> }))
vi.mock('iwer', () => ({
  metaQuest3: { name: 'q3' },
  metaQuestPro: { name: 'pro' },
  XRDevice: class {
    sem?: { loadDefaultEnvironment: ReturnType<typeof vi.fn> }
    installRuntime = vi.fn()
    installDevUI = vi.fn()
    installSEM = vi.fn(() => (this.sem = { loadDefaultEnvironment: vi.fn() }))
    constructor(public config: unknown) {
      iwer.devices.push(this as never)
    }
  },
}))
vi.mock('@iwer/devui', () => ({ DevUI: 'DevUI' }))
vi.mock('@iwer/sem', () => ({ SyntheticEnvironmentModule: 'SEM' }))

const store = () => ({ setState: vi.fn() }) as unknown as XRStore & { setState: ReturnType<typeof vi.fn> }
const page = (hostname: string, xr?: { isSessionSupported(mode: string): Promise<boolean> }) => {
  vi.stubGlobal('window', { location: { hostname } })
  vi.stubGlobal('navigator', { xr })
}

afterEach(() => {
  vi.unstubAllGlobals()
  iwer.devices.length = 0
})

describe('createXrEmulator', () => {
  it('on localhost without a headset: a Quest 3 forced over navigator.xr, its dev UI and a living room', async () => {
    page('localhost', { isSessionSupported: async () => false })
    const s = store()
    const device = (await createXrEmulator().install(s)) as unknown as Record<string, ReturnType<typeof vi.fn>> & { config: unknown; sem: { loadDefaultEnvironment: ReturnType<typeof vi.fn> } }
    expect(device.config).toEqual({ name: 'q3' })
    expect(device.installRuntime).toHaveBeenCalledWith({ forceInstall: true })
    expect(device.installDevUI).toHaveBeenCalledWith('DevUI')
    expect(device.sem.loadDefaultEnvironment).toHaveBeenCalledWith('living_room')
    expect(s.setState).toHaveBeenCalledWith({ emulator: device })
  })

  it('takes a device and room, or none of the extras', async () => {
    page('127.0.0.1')
    const a = (await createXrEmulator({ device: 'metaQuestPro', room: 'kitchen' }).install(store())) as unknown as { config: unknown; sem: { loadDefaultEnvironment: ReturnType<typeof vi.fn> } }
    expect(a.config).toEqual({ name: 'pro' })
    expect(a.sem.loadDefaultEnvironment).toHaveBeenCalledWith('kitchen')
    const b = (await createXrEmulator({ room: false, devUI: false }).install(store())) as unknown as Record<string, ReturnType<typeof vi.fn>>
    expect(b.installDevUI).not.toHaveBeenCalled()
    expect(b.installSEM).not.toHaveBeenCalled()
  })

  it('stays out of the way of a real headset, of other hosts unless told, and of SSR', async () => {
    page('localhost', { isSessionSupported: async (mode) => mode === 'immersive-ar' })
    expect(await createXrEmulator().install(store())).toBeUndefined()
    page('localhost', { isSessionSupported: (mode) => (mode === 'immersive-vr' ? Promise.resolve(true) : Promise.reject(new Error('x'))) })
    expect(await createXrEmulator().install(store())).toBeUndefined()
    page('example.com')
    expect(await createXrEmulator().install(store())).toBeUndefined()
    expect(await createXrEmulator({ inject: 'always' }).install(store())).toBeDefined()
    vi.unstubAllGlobals()
    expect(await createXrEmulator().install(store())).toBeUndefined()
    // A browser whose support checks fail counts as no headset.
    page('localhost', { isSessionSupported: () => Promise.reject(new Error('blocked')) })
    expect(await createXrEmulator().install(store())).toBeDefined()
  })
})
