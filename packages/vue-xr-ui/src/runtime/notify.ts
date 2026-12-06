import { computed, shallowRef, type ComputedRef, type InjectionKey, type Ref, type ShallowRef } from 'vue'

/** How a notification reads: its colour and icon, and whether it closes by itself. */
export type XrNotificationType = 'info' | 'success' | 'warning' | 'error'

/** A button on a notification: "Retry", "Undo", "Open". */
export interface XrNotificationAction {
  /** Text on the button. */
  label: string
  /** Runs when it is pressed, from the toast or from the notification centre. */
  onPress: () => unknown
}

/** What `notify()` takes. */
export interface XrNotifyOptions {
  /** `info` (default), `success`, `warning` or `error`. */
  type?: XrNotificationType
  /** One short line. */
  title: string
  /** More detail, under the title. */
  text?: string
  /** A button on the toast and in the centre. A toast with an action stays until it is pressed or dismissed. */
  action?: XrNotificationAction
  /**
   * Keep the toast until the user dismisses it. Errors, warnings and toasts
   * with an action always do; `info` and `success` close by themselves.
   */
  persistent?: boolean
  /** Milliseconds a closing toast stays, counted only while it is in view. Defaults to the toaster's `duration`. */
  duration?: number
  /** Replaces the notification with this id (a "Saving…" that turns into "Saved"), else a new id. */
  id?: string
}

/** One notification, as the history keeps it. */
export interface XrNotification {
  readonly id: string
  readonly type: XrNotificationType
  readonly title: string
  readonly text?: string
  readonly action?: XrNotificationAction
  /** Stays as a toast until dismissed: errors, warnings, toasts with an action, or `persistent`. */
  readonly persistent: boolean
  readonly duration?: number
  /** When it was posted, `Date.now()`. */
  readonly time: number
  /** Seen in the centre, acted on, or dismissed. */
  readonly read: boolean
  /** Still shown as a toast. */
  readonly toast: boolean
}

/** What `useXrNotify()` returns: the scene's notification queue and history. */
export interface XrNotifier {
  /** Posts a notification: a toast in every XrToaster of the scene, and an entry in the history. Returns its id. */
  notify(options: XrNotifyOptions): string
  /** Every notification still kept, newest first. */
  readonly history: ComputedRef<readonly XrNotification[]>
  /** The ones still shown as toasts, oldest first. */
  readonly toasts: ComputedRef<readonly XrNotification[]>
  /** How many are not read yet. */
  readonly unread: ComputedRef<number>
  /** How many the history keeps; the oldest go first. Default 50. */
  readonly max: Ref<number>
  /** Closes its toast and marks it read. It stays in the history. */
  dismiss(id: string): void
  /** Runs its action, closes its toast and marks it read. */
  act(id: string): void
  /** Closes the toast of one that timed out: it stays unread in the history. */
  expire(id: string): void
  /** Marks one, or every one, read. */
  markRead(id?: string): void
  /** Drops one from the history (and its toast). */
  remove(id: string): void
  /** Empties the history and closes every toast. */
  clear(): void
}

let nextId = 0

/** Errors, warnings and toasts with an action never close on a timer (Carbon's rule). */
const staysByDefault = (o: XrNotifyOptions) => o.persistent === true || o.type === 'error' || o.type === 'warning' || o.action != null

export function createNotifier(options: { max?: number } = {}): XrNotifier {
  // Oldest first; small, so whole-array updates are fine.
  const items: ShallowRef<readonly XrNotification[]> = shallowRef([])
  const max = shallowRef(options.max ?? 50)

  const update = (id: string, change: Partial<XrNotification>) => {
    items.value = items.value.map((n) => (n.id === id ? { ...n, ...change } : n))
  }
  const trim = (list: readonly XrNotification[]) => (list.length > max.value ? list.slice(list.length - Math.max(0, max.value)) : list)

  const history = computed(() => [...items.value].reverse())
  const toasts = computed(() => items.value.filter((n) => n.toast))
  const unread = computed(() => items.value.reduce((count, n) => count + (n.read ? 0 : 1), 0))

  return {
    history,
    toasts,
    unread,
    max,
    notify(o) {
      const id = o.id ?? `n${++nextId}`
      const item: XrNotification = {
        id,
        type: o.type ?? 'info',
        title: o.title,
        text: o.text,
        action: o.action,
        persistent: staysByDefault(o),
        duration: o.duration,
        time: Date.now(),
        read: false,
        toast: true,
      }
      // A replaced one moves to the end: it is news again.
      items.value = trim([...items.value.filter((n) => n.id !== id), item])
      return id
    },
    dismiss: (id) => update(id, { toast: false, read: true }),
    expire: (id) => update(id, { toast: false }),
    act(id) {
      const item = items.value.find((n) => n.id === id)
      if (!item) return
      update(id, { toast: false, read: true })
      item.action?.onPress()
    },
    markRead(id) {
      items.value = items.value.map((n) => (n.read || (id != null && n.id !== id) ? n : { ...n, read: true }))
    },
    remove(id) {
      items.value = items.value.filter((n) => n.id !== id)
    },
    clear() {
      items.value = []
    },
  }
}

export const XR_NOTIFIER: InjectionKey<XrNotifier> = Symbol('vue-xr-ui:notifier')
