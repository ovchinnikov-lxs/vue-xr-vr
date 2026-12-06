import type { InjectionKey, Ref, ShallowRef } from 'vue'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import type { createXRStore } from '@pmndrs/xr'
import type { ThemeTokens } from '@vue-xr-ui/tokens'
import type { Object3D, Vector3 } from 'three'
import type { ControlPointerEvent } from './press'
import type { PlaneTracker } from './planes'

/** Called every frame, in and out of an XR session. `delta` is in milliseconds. */
export type FrameCallback = (delta: number, frame: XRFrame | undefined) => void

export interface FrameHub {
  add(cb: FrameCallback): () => void
}

/** The store created by @pmndrs/xr's vanilla `createXRStore`. */
export type XRStore = ReturnType<typeof createXRStore>

export type XrMode = 'immersive-vr' | 'immersive-ar'

/**
 * App-wide XR state. It lives above <TresCanvas> so that regular DOM UI
 * (an "Enter VR" button, a settings page) can read it and start a session.
 */
export interface XrController {
  store: ShallowRef<XRStore | undefined>
  session: ShallowRef<XRSession | undefined>
  mode: Ref<XrMode | null>
  isPresenting: Readonly<Ref<boolean>>
  /**
   * The session has a system keyboard (Meta Quest Browser:
   * `XRSession.isSystemKeyboardSupported`). It opens by itself when a text
   * field is focused, so <XrKeyboard> hides itself to not show two keyboards.
   */
  systemKeyboard: Readonly<Ref<boolean>>
  supported: Ref<{ vr: boolean; ar: boolean }>
  enterVR(): Promise<void>
  enterAR(): Promise<void>
  exit(): Promise<void>
}

/** Where the viewer is, provided by <XrScene>. */
export interface XrView {
  /** World position of the viewer's head (the XR camera in a session, else the scene camera). */
  headPosition(target: Vector3): Vector3
  /** World direction the viewer looks in (unit vector). */
  headDirection(target: Vector3): Vector3
  /** Calls `cb` when the user recentres the view (the floor origin moves). */
  onRecenter(cb: () => void): () => void
}

/** A pointerdown seen by <XrScene>'s press hub: the event plus the object it hit first. */
export type ScenePointerEvent = ControlPointerEvent & { object?: Object3D }

/**
 * Every press that starts in the scene, provided by <XrScene>: on any
 * vue-xr-ui root or inside it, and on empty space. Popups use it to close on
 * a press outside them. Presses on other three.js objects are not seen.
 */
export interface PressHub {
  /** Listens on a layout root; called by every root (runtime/node.ts). */
  addRoot(root: Object3D): () => void
  /** Calls `cb` on every pointerdown on a root, inside it, or on empty space. */
  onDown(cb: (event: ScenePointerEvent) => void): () => void
}

export const XR_PLANES: InjectionKey<PlaneTracker> = Symbol('vue-xr-ui:planes')
export const XR_VIEW: InjectionKey<XrView> = Symbol('vue-xr-ui:view')
export const XR_CONTROLLER: InjectionKey<XrController> = Symbol('vue-xr-ui:controller')
export const XR_THEME: InjectionKey<Ref<ThemeTokens>> = Symbol('vue-xr-ui:theme')
export const XR_REDUCED_MOTION: InjectionKey<Ref<boolean>> = Symbol('vue-xr-ui:reduced-motion')
export const PRESS_HUB: InjectionKey<PressHub> = Symbol('vue-xr-ui:press-hub')
export const FRAME_HUB: InjectionKey<FrameHub> = Symbol('vue-xr-ui:frame-hub')
/**
 * The renderOrder (and pointerEventsOrder) of the UI around a component:
 * 0 in the scene, higher inside a dialog, which is drawn over its backdrop.
 * Things drawn on top of their surroundings (popups, tooltips) go one above.
 */
export const RENDER_LAYER: InjectionKey<Readonly<Ref<number>>> = Symbol('vue-xr-ui:render-layer')
/**
 * A frame without a background of its own (XrWindow, XrDialog): the
 * XrPanel placed directly in it is the outer plate, drawn from both sides.
 */
export const SURFACE_HOST: InjectionKey<object> = Symbol('vue-xr-ui:surface-host')
/**
 * Room a window keeps under its body for a bottom XrOrnament, in dmm: its
 * handle moves down by that much, so the ornament does not cover it.
 */
export const WINDOW_BOTTOM_ROOM: InjectionKey<{ set(owner: object, dmm: number): void; remove(owner: object): void }> = Symbol('vue-xr-ui:window-bottom-room')
/** The uikit component a child should attach to. Absent for layout roots. */
export const UIKIT_PARENT: InjectionKey<UikitComponent> = Symbol('vue-xr-ui:uikit-parent')

/** Provided by <XrArc> to what it lays out: a window moved by hand (or anchored) leaves the arc. */
export interface ArcSlot {
  release(object: Object3D): void
  /** Whether `parent` is the arc's own group (its children are laid out; deeper ones are not). */
  owns(parent: Object3D): boolean
}
export const XR_ARC: InjectionKey<ArcSlot> = Symbol('vue-xr-ui:arc')
