# <code>&lt;XrToaster&gt;</code>

Toasts for the scene's notifications, in view wherever the user looks. Their
timer runs only while they are seen.

<LiveDemo demo="notifications" />

## Usage

Post with [`useXrNotify()`](../reference/composables#usexrnotify), anywhere in
the scene; place one `<XrToaster>` to show them.

```vue
<script setup>
import { XrToaster, useXrNotify } from 'vue-xr-ui'

const { notify } = useXrNotify()

async function save() {
  try {
    await api.save()
    notify({ type: 'success', title: 'Saved' })
  } catch {
    notify({ id: 'save', type: 'error', title: 'Save failed', action: { label: 'Retry', onPress: save } })
  }
}
</script>

<template>
  <XrToaster />
</template>
```

## What closes, and when

- `info` and `success` close by themselves after `duration` (5 s), counted
  **only while the toasts are in view**: within `viewAngle` of where the user
  looks, with the session visible (not while the headset is off the face or
  the system menu is open) and with no pointer resting on them. A toast
  posted while the user looked at another wall waits for them.
- `error`, `warning`, a toast with an `action`, and `persistent: true` stay
  until the user presses the cross or the action. This follows Carbon's rule
  that critical and actionable notifications never time out.
- Everything stays in the history: [`<XrNotificationCenter>`](./XrNotificationCenter)
  lists it, with each action still there.

The stack follows the viewer lazily, like [`<XrFollow>`](./XrFollow), below
their line of sight; `:follow="false"` leaves it where it is (or at
`position`). At most `max` toasts show; newer ones push the oldest into the
history. With reduced motion, cards appear without rising in, and the stack
jumps instead of gliding.

Each card is named `toast-<id>` (`notify({ id })`), with its buttons `action`
and `close`: tests find them with `scene.getObjectByName`.

## API

<!--@include: ./api/XrToaster.md-->
