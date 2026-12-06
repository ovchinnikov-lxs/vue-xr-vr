---
"vue-xr-ui": minor
"@vue-xr-ui/tokens": minor
---

Notifications with history: `useXrNotify()` posts toasts (`info`, `success`, `warning`, `error`, with an optional action) and keeps a history with read / unread. `<XrToaster>` shows them in view, following the viewer lazily; a toast's timer runs only while it is in view, and errors, warnings and toasts with an action stay until dismissed or acted on. `<XrNotificationCenter>` lists the history with the unread count and each action. Themes get optional `success` and `warning` colours.
