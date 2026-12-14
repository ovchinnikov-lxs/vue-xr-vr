import { defineComponent, h, type PropType } from 'vue'
import { useXrNotify } from '../composables/useXrNotify'
import { useXrTheme } from '../composables/useXrTheme'
import { layoutProps } from '../runtime/layout'
import { partsProp } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'
import { CHECK_ICON, X_ICON } from '../runtime/icons'
import { XrBox } from './XrBox'
import { XrButton } from './XrButton'
import { XrIcon } from './XrIcon'
import { XrList, XrListItem } from './XrList'
import { XrPanel } from './XrPanel'
import { XrText } from './XrText'
import { notificationLook } from './XrToaster'

const clock = (time: number) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/**
 * The history of the scene's notifications (`useXrNotify`): what came in,
 * unread first marked, with each one's action still there. A failure the
 * user missed keeps its "Retry" here after its toast is gone.
 *
 * ```vue
 * <XrHandMenu hand="left">
 *   <XrNotificationCenter :width="320" />
 * </XrHandMenu>
 * ```
 *
 * A panel: a root of its own in a hand menu, an XrFollow HUD or anywhere in
 * the scene, or nested in another panel. Pressing an entry marks it read;
 * the cross removes it; the check marks all read; "Clear" empties the
 * history.
 */
export const XrNotificationCenter = defineComponent({
  name: 'XrNotificationCenter',
  inheritAttrs: false,
  props: {
    ...layoutProps,
    /** The heading. */
    title: { type: String, default: 'Notifications' },
    /** Shown while the history is empty. */
    emptyText: { type: String, default: 'Nothing new' },
    /** Height (dmm) above which the list scrolls. */
    maxHeight: { type: Number, default: 300 },
    /** Reading distance in metres, when it is a root panel (see XrPanel). */
    distance: Number,
    /** Raw uikit properties per inner part: `header`, `badge` (the unread count), `item` (each entry), `empty`. */
    parts: partsProp<'header' | 'badge' | 'item' | 'empty'>(),
  },
  emits: {
    /** An entry was pressed (it is now read). */
    select: (_id: string) => true,
  },
  setup(props, { attrs, emit }) {
    const styled = useComponentStyle('XrNotificationCenter', props)
    const theme = useXrTheme()
    const notifier = useXrNotify()

    return () => {
      const t = theme.value
      const c = t.colors
      const history = notifier.history.value
      const unread = notifier.unread.value
      const { title: _t, emptyText: _e, maxHeight: _m, parts: _p, ui: _u, ...panelProps } = props

      const header = h(XrBox, { name: 'header', direction: 'row', align: 'center', gap: 2, ui: styled.parts.header }, () => [
        h(XrText, { variant: 'title', text: props.title, ui: { flexGrow: 1, flexShrink: 1 } }),
        unread > 0
          ? h(
              XrBox,
              {
                name: 'badge',
                align: 'center',
                justify: 'center',
                ui: {
                  minWidth: 32,
                  height: 32,
                  paddingX: t.space[2],
                  borderRadius: t.radius.full,
                  backgroundColor: c.primary,
                  color: c.onPrimary,
                  ...styled.parts.badge,
                },
              },
              () => [h(XrText, { variant: 'caption', text: String(unread), ui: { fontWeight: 'bold', color: c.onPrimary } })],
            )
          : null,
        unread > 0 ? h(XrButton, { name: 'read-all', 'aria-label': 'Mark all as read', variant: 'ghost', size: 'sm', icon: CHECK_ICON, onClick: () => notifier.markRead() }) : null,
        history.length > 0 ? h(XrButton, { name: 'clear-all', variant: 'ghost', size: 'sm', label: 'Clear', onClick: () => notifier.clear() }) : null,
      ])

      const body =
        history.length === 0
          ? h(XrText, { name: 'empty', muted: true, text: props.emptyText, ui: { paddingY: t.space[4], ...styled.parts.empty } })
          : h(XrList, { name: 'notifications', maxHeight: props.maxHeight, gap: 1 }, () =>
              history.map((n) => {
                const look = notificationLook(t, n.type)
                return h(
                  XrListItem,
                  {
                    key: n.id,
                    name: `notification-${n.id}`,
                    selected: !n.read,
                    ui: { flexDirection: 'row', alignItems: 'center', gap: t.space[3], paddingRight: t.space[1], ...styled.parts.item },
                    onClick: () => {
                      notifier.markRead(n.id)
                      emit('select', n.id)
                    },
                  },
                  () => [
                    h(XrIcon, { icon: look.icon, size: 24, color: look.color, ui: { flexShrink: 0 } }),
                    h(XrBox, { gap: 0, grow: 1, ui: { flexShrink: 1, minWidth: 0 } }, () => [
                      h(XrText, { variant: 'label', text: n.title }),
                      h(XrText, { variant: 'caption', muted: true, text: n.text ? `${clock(n.time)} • ${n.text}` : clock(n.time) }),
                    ]),
                    n.action
                      ? h(XrButton, { name: 'action', size: 'sm', label: n.action.label, ui: { flexShrink: 0 }, onClick: () => notifier.act(n.id) })
                      : null,
                    h(XrButton, { name: 'remove', 'aria-label': 'Remove', variant: 'ghost', size: 'sm', icon: X_ICON, ui: { flexShrink: 0 }, onClick: () => notifier.remove(n.id) }),
                  ],
                )
              }),
            )

      return h(XrPanel, { ...attrs, ...panelProps, gap: props.gap ?? 3, ui: styled.ui }, () => [header, body])
    }
  },
})
