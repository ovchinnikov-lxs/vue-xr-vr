import type { XRStore } from './context'

export type EmulatedDevice = 'metaQuest3' | 'metaQuest2' | 'metaQuestPro' | 'oculusQuest1'
/**
 * A synthetic room for passthrough, planes and meshes: a scanned capture
 * (`living_room`, `office_small`...) or a furnished procedural room
 * (`kitchen`, `bedroom`...), all bundled with @iwer/sem.
 */
export type EmulatedRoom =
  | 'office_small'
  | 'meeting_room'
  | 'living_room'
  | 'music_room'
  | 'office_large'
  | 'bedroom'
  | 'conference_room'
  | 'home_office'
  | 'kitchen'
  | 'music_studio'
  | 'open_office'
  | 'open_studio'
  | 'sunlit_living_room'

export interface EmulatorOptions {
  /** Which headset to emulate. Default: Quest 3. */
  device?: EmulatedDevice
  /** Synthetic room for MR (passthrough, planes, meshes). `false` for none. */
  room?: EmulatedRoom | false
  /** Where to inject: only on localhost (default), or always. */
  inject?: 'localhost' | 'always'
  /**
   * The emulator's on-screen controls (move the headset, controllers and
   * hands with the mouse). Turn off for automated tests that drive the
   * device from code.
   */
  devUI?: boolean
}

/**
 * A WebXR emulator for <XrScene :emulator>. Made by `createXrEmulator()`
 * from `vue-xr-ui/emulator`, a separate entry so apps that do not use it
 * never bundle or install IWER.
 */
export interface XrEmulator {
  /** Injects the emulator into the store when no real headset is found. */
  install(store: XRStore): Promise<unknown>
}
