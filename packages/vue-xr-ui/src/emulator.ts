import type { XRDevice } from 'iwer'
import type { XRStore } from './runtime/context'
import type { EmulatorOptions, XrEmulator } from './runtime/emulator'

export type { EmulatedDevice, EmulatedRoom, EmulatorOptions, XrEmulator } from './runtime/emulator'

/**
 * A virtual headset (IWER, Meta's WebXR emulator: a Quest 3 with
 * controllers, hands and a synthetic room) for development without one.
 * Pass it to `<XrScene :emulator>`; it is injected on localhost when no real
 * headset is found. Needs `iwer`, `@iwer/devui` and `@iwer/sem` installed
 * (optional peer dependencies).
 *
 * ```ts
 * import { createXrEmulator } from 'vue-xr-ui/emulator'
 * const emulator = import.meta.env.DEV ? createXrEmulator({ room: 'kitchen' }) : undefined
 * ```
 *
 * @pmndrs/xr can emulate too, but its injection calls IWER's installRuntime()
 * without `forceInstall`, and IWER >= 2.3 then refuses to override the
 * `navigator.xr` that desktop Chrome always exposes (even with no headset).
 * So we do it here: same idea, with `forceInstall`.
 */
export function createXrEmulator(options: EmulatorOptions = {}): XrEmulator & { install(store: XRStore): Promise<XRDevice | undefined> } {
  return { install: (store) => injectEmulator(store, options) }
}

async function injectEmulator(store: XRStore, options: EmulatorOptions): Promise<XRDevice | undefined> {
  if (typeof window === 'undefined') return undefined
  const inject = options.inject ?? 'localhost'
  if (inject === 'localhost' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) return undefined

  const xr = navigator.xr
  if (xr) {
    const [vr, ar] = await Promise.all([
      xr.isSessionSupported('immersive-vr').catch(() => false),
      xr.isSessionSupported('immersive-ar').catch(() => false),
    ])
    if (vr || ar) return undefined
  }

  // Loaded lazily: the emulator and its rooms are several MB, and an app
  // that imports this entry for development should not pay for it on a headset.
  const [iwer, { DevUI }, { SyntheticEnvironmentModule }] = await Promise.all([
    import('iwer'),
    import('@iwer/devui'),
    import('@iwer/sem'),
  ])
  const device = new iwer.XRDevice(iwer[options.device ?? 'metaQuest3'])
  device.installRuntime({ forceInstall: true })
  if (options.devUI !== false) device.installDevUI(DevUI)
  if (options.room !== false) {
    device.installSEM(SyntheticEnvironmentModule)
    device.sem?.loadDefaultEnvironment(options.room ?? 'living_room')
  }
  store.setState({ emulator: device })
  return device
}
