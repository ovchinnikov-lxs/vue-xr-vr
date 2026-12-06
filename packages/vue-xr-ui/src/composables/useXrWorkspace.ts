import { inject } from 'vue'
import { createWorkspace, XR_WORKSPACE, type XrWorkspace } from '../runtime/workspace'

/** Outside any <XrScene>: an empty workspace, so the call never fails. */
let pageWorkspace: XrWorkspace | undefined

/**
 * The windows of the scene, together: which one is active, open and close
 * them by name, bring them all back in front of the viewer, save and load
 * where they are.
 *
 * ```ts
 * const workspace = useXrWorkspace()
 * workspace.recenter()           // every open window in an arc in front of you
 * workspace.layout('desk')       // save where the named windows are
 * workspace.restore('desk')      // ...and put them back later
 * workspace.setOpen('mail', true)
 * ```
 *
 * Every `<XrWindow>` in the `<XrScene>` joins it; windows are saved under
 * their `name`. Call this in a component inside the scene.
 */
export function useXrWorkspace(): XrWorkspace {
  return inject(XR_WORKSPACE, undefined)?.api ?? (pageWorkspace ??= createWorkspace(undefined).api)
}
