import { computed, defineComponent, h, inject, onBeforeUnmount, type PropType } from 'vue'
import { Container } from '@pmndrs/uikit'
import { Vector3 } from 'three'
import { pixelSizeAt, type ThemeTokens } from '@vue-xr-ui/tokens'
import { useXr } from '../composables/useXr'
import { useXrFrame } from '../composables/useXrFrame'
import { useXrNotify } from '../composables/useXrNotify'
import { useXrTheme } from '../composables/useXrTheme'
import { useXrReducedMotion } from '../composables/useXrReducedMotion'
import { FRAME_HUB, XR_VIEW } from '../runtime/context'
import { useEnterMotion } from '../runtime/motion'
import { useUikitNode } from '../runtime/node'
import { partsProp, type XrParts } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'
import { ERROR_ICON, INFO_ICON, SUCCESS_ICON, WARNING_ICON, X_ICON } from '../runtime/icons'
import type { XrNotification, XrNotificationType } from '../runtime/notify'
import { XrBox } from './XrBox'
import { XrButton } from './XrButton'
import { XrFollow } from './XrFollow'
import { XrIcon } from './XrIcon'
import { XrText } from './XrText'

type ToastPart = 'toast' | 'icon' | 'title' | 'text' | 'action' | 'close'

/** The colour and icon of a notification type, from the theme. */
export function notificationLook(theme: ThemeTokens, type: XrNotificationType) {
  const c = theme.colors
  switch (type) {
    case 'success':
      return { color: c.success ?? c.primary, icon: SUCCESS_ICON }
    case 'warning':
      return { color: c.warning ?? c.danger, icon: WARNING_ICON }
    case 'error':
      return { color: c.danger, icon: ERROR_ICON }
    default:
      return { color: c.primary, icon: INFO_ICON }
  }
}

const head = new Vector3()
const forward = new Vector3()
const at = new Vector3()

/**
 * Shows the scene's notifications (`useXrNotify().notify(...)`) as toasts
 * that stay in view: a stack in front of the viewer, below their line of
 * sight, that follows them lazily like an XrFollow.
 *
 * ```vue
 * <XrToaster />
 * ```
 *
 * In a headset the user may not be looking: a toast's timer runs only while
 * the toasts are in view (within `viewAngle` of where the user looks, the
 * session visible, no pointer resting on it), so nothing expires unseen.
 * `info` and `success` close once they were in view for their duration;
 * errors, warnings and toasts with an action stay until dismissed or acted
 * on. Every one stays in the history (`<XrNotificationCenter>`).
 */
export const XrToaster = defineComponent({
  name: 'XrToaster',
  inheritAttrs: false,
  props: {
    /** Milliseconds a closing toast stays in view, unless `notify` gives its own `duration`. */
    duration: { type: Number, default: 5000 },
    /** How many toasts show at once, newest last; the rest wait in the history. */
    max: { type: Number, default: 3 },
    /** Width of a toast, in dmm. */
    width: { type: Number, default: 400 },
    /** Follow the viewer (see XrFollow). `false` leaves the stack where it is, or at `position`. */
    follow: { type: Boolean, default: true },
    /** Distance in front of the viewer, in metres. */
    distance: { type: Number, default: 0.75 },
    /** Height of the bottom of the stack relative to the eyes, in metres. */
    height: { type: Number, default: -0.18 },
    /** How far, in degrees, it may drift from straight ahead before it follows (XrFollow `angle`). */
    angle: { type: Number, default: 25 },
    /** Toasts count as seen while they are within this many degrees of where the user looks. */
    viewAngle: { type: Number, default: 35 },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties for the stack, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /** Raw uikit properties per inner part: `toast` (each card), `icon`, `title`, `text`, `action` (its button), `close`. */
    parts: partsProp<ToastPart>(),
  },
  setup(props, { attrs }) {
    const styled = useComponentStyle('XrToaster', props)
    const theme = useXrTheme()
    const notifier = useXrNotify()
    const xr = useXr()
    const view = inject(XR_VIEW, undefined)
    if (!view) throw new Error('[vue-xr-ui] <XrToaster> must be placed inside <XrScene>.')

    const shown = computed(() => notifier.toasts.value.slice(-Math.max(1, props.max)))
    const waiting = computed(() => notifier.toasts.value.length - shown.value.length)
    /** Time each closing toast has been in view, by id. */
    const seen = new Map<string, number>()
    const hovered = new Set<string>()

    const inView = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
      const session = xr.session.value
      // The headset is off the face, or the system menu is over the scene.
      if (session && session.visibilityState !== 'visible') return false
      view.headPosition(head)
      view.headDirection(forward)
      // Its placement: uikit keeps a root's anchor offset in its own matrix.
      at.copy(node.position)
      node.parent?.localToWorld(at)
      at.sub(head)
      if (at.lengthSq() < 1e-6) return true
      return at.angleTo(forward) <= (props.viewAngle * Math.PI) / 180
    }

    useXrFrame((delta) => {
      const toasts = shown.value
      if (toasts.length === 0) return
      for (const id of seen.keys()) if (!toasts.some((n) => n.id === id)) seen.delete(id)
      if (!inView()) return
      for (const toast of toasts) {
        if (toast.persistent || hovered.has(toast.id)) continue
        const time = (seen.get(toast.id) ?? 0) + delta
        seen.set(toast.id, time)
        if (time >= (toast.duration ?? props.duration)) notifier.expire(toast.id)
      }
    })

    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      ({ isRoot }) => ({
        ...(isRoot ? { pixelSize: pixelSizeAt(props.distance), anchorY: 'bottom' } : {}),
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: theme.value.space[2],
        width: props.width,
        display: notifier.toasts.value.length > 0 ? 'flex' : 'none',
        ...styled.ui,
      }),
    )
    node.name = (attrs.name as string | undefined) ?? 'toaster'

    return () => {
      const { name: _name, ...groupAttrs } = attrs
      return h(
        XrFollow,
        {
          ...groupAttrs,
          active: props.follow,
          distance: props.distance,
          height: props.height,
          angle: props.angle,
        },
        // `position` and friends place the follow group, not the stack in it.
        () =>
          render([
            waiting.value > 0
              ? h(XrText, { key: 'more', variant: 'caption', muted: true, align: 'center', text: `+${waiting.value} more in notifications` })
              : null,
            ...shown.value.map((toast) =>
              h(XrToast, {
                key: toast.id,
                toast,
                parts: styled.parts,
                onHover: (on: boolean) => (on ? hovered.add(toast.id) : hovered.delete(toast.id)),
                onAct: () => notifier.act(toast.id),
                onDismiss: () => notifier.dismiss(toast.id),
              }),
            ),
          ], { position: [0, 0, 0], rotation: [0, 0, 0] }),
      )
    }
  },
})

/** One card in the stack. */
const XrToast = defineComponent({
  name: 'XrToast',
  inheritAttrs: false,
  props: {
    toast: { type: Object as PropType<XrNotification>, required: true },
    parts: { type: Object as PropType<XrParts<ToastPart>>, default: () => ({}) },
    onHover: { type: Function as PropType<(on: boolean) => void>, required: true },
    onAct: { type: Function as PropType<() => void>, required: true },
    onDismiss: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const theme = useXrTheme()
    const reduced = useXrReducedMotion()
    // Each card rises in on its own; with reduced motion it just appears.
    const enter = useEnterMotion(() => ({ enter: 'rise', duration: 280 }), inject(FRAME_HUB, undefined), () => reduced.value, () => true)
    const pointers = new Set<number>()
    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        const look = notificationLook(t, props.toast.type)
        return {
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.space[3],
          paddingY: t.space[3],
          paddingLeft: t.space[4],
          paddingRight: t.space[2],
          borderRadius: t.radius.lg,
          backgroundColor: t.colors.surfaceRaised,
          borderWidth: 1,
          borderLeftWidth: 6,
          borderColor: t.colors.border,
          borderLeftColor: look.color,
          color: t.colors.text,
          onPointerEnter: (e: { pointerId?: number }) => {
            if (e.pointerId == null) return
            pointers.add(e.pointerId)
            props.onHover(true)
          },
          onPointerLeave: (e: { pointerId?: number }) => {
            if (e.pointerId != null) pointers.delete(e.pointerId)
            if (pointers.size === 0) props.onHover(false)
          },
          ...props.parts.toast,
          ...enter.value,
        }
      },
    )
    onBeforeUnmount(() => props.onHover(false))
    node.name = `toast-${props.toast.id}`

    return () => {
      const t = theme.value
      const toast = props.toast
      const look = notificationLook(t, toast.type)
      return render([
        h(XrIcon, { icon: look.icon, size: 28, color: look.color, ui: { flexShrink: 0, ...props.parts.icon } }),
        h(XrBox, { gap: 0, grow: 1, ui: { flexShrink: 1, minWidth: 0 } }, () => [
          h(XrText, { variant: 'label', text: toast.title, ui: props.parts.title }),
          toast.text ? h(XrText, { variant: 'caption', muted: true, text: toast.text, ui: props.parts.text }) : null,
        ]),
        toast.action
          ? h(XrButton, { name: 'action', variant: 'secondary', size: 'sm', label: toast.action.label, ui: { flexShrink: 0, ...props.parts.action }, onClick: props.onAct })
          : null,
        h(XrButton, { name: 'close', 'aria-label': 'Dismiss', variant: 'ghost', size: 'sm', icon: X_ICON, ui: { flexShrink: 0, ...props.parts.close }, onClick: props.onDismiss }),
      ])
    }
  },
})
