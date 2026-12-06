import { inject } from 'vue'
import { createNotifier, XR_NOTIFIER, type XrNotifier } from '../runtime/notify'

/** Outside any <XrScene> (unit tests, DOM code): one page-wide queue. */
let pageNotifier: XrNotifier | undefined

/**
 * The notifications of the scene: post a toast, and keep a history the user
 * can come back to.
 *
 * ```ts
 * const { notify } = useXrNotify()
 * notify({ type: 'success', title: 'Saved' })
 * notify({ type: 'error', title: 'Save failed', action: { label: 'Retry', onPress: save } })
 * ```
 *
 * `<XrToaster>` shows the toasts and `<XrNotificationCenter>` the history.
 * `info` and `success` close by themselves once they were in view for
 * their duration; errors, warnings and toasts with an action stay until the
 * user dismisses them or presses the action, so a failure that happened
 * while the user looked away is still there when they turn back. Each
 * <XrScene> has its own queue: call this in a component inside it.
 */
export function useXrNotify(): XrNotifier {
  return inject(XR_NOTIFIER, undefined) ?? (pageNotifier ??= createNotifier())
}
