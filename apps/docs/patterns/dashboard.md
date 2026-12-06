# Dashboard

Several panels around the user, a small bar that never gets lost, a menu
on the hand, and feedback that waits until the user sees it. The demo app's
smart-home dashboard is this pattern.

<LiveDemo demo="dashboard" />

## The parts

- **Panels on an arc.** [`<XrArc>`](../components/XrArc) keeps every panel
  the same distance from the eyes and turned to face them. Panels the user
  moves (windows) leave the arc and stay put; with `anchor` they stay there
  next visit too.
- **A heads-up bar.** [`<XrFollow>`](../components/XrFollow) with a small
  panel below the line of sight: status and the way out. It follows lazily,
  so it does not swim with every small head turn.
- **A hand menu.** [`<XrHandMenu>`](../components/XrHandMenu) opens when the
  user looks at their palm: settings and the notification history.
- **Feedback.** [`useXrNotify()`](../reference/composables#usexrnotify) with
  [`<XrToaster>`](../components/XrToaster) and
  [`<XrNotificationCenter>`](../components/XrNotificationCenter): a failed
  command stays as a toast with Retry, even if the user was looking at
  another room, and the hand menu keeps the history.

```vue
<template>
  <XrArc :radius="1.3" :height="1.35">
    <RoomWindow v-for="room in rooms" :key="room.id" :room="room" />
  </XrArc>

  <XrFollow :distance="0.75" :height="-0.42">
    <XrPanel direction="row" :gap="2" :padding="3">
      <XrText variant="label">{{ status }}</XrText>
      <XrExitButton />
    </XrPanel>
  </XrFollow>

  <XrHandMenu hand="left">
    <XrNotificationCenter :width="320" :max-height="200" />
  </XrHandMenu>
  <XrToaster />
</template>
```

```ts
const { notify } = useXrNotify()
async function toggle(light: Light) {
  if (!(await home.call(light))) {
    notify({ id: light.id, type: 'error', title: 'Not done', text: `${light.name} did not answer.`, action: { label: 'Retry', onPress: () => toggle(light) } })
  }
}
```

## Guidance it follows

- Put content within a comfortable field of view and at a comfortable
  distance; avoid head-locked UI, use lazy follow for what must stay
  visible ([Meta: Horizon OS design](https://developers.meta.com/horizon/design/)).
- Keep feedback until the user has seen it; errors keep their action
  ([Material: snackbars](https://m3.material.io/components/snackbar/guidelines)).
- Curved rows of panels ([Android XR: spatial UI](https://developer.android.com/design/ui/xr)).
