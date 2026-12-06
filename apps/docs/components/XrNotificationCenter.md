# <code>&lt;XrNotificationCenter&gt;</code>

The history of the scene's notifications, with the unread count and each
notification's action. A failure the user missed keeps its Retry here after
its toast is gone.

<LiveDemo demo="notifications" />

## Usage

A panel: a root of its own in a [hand menu](./XrHandMenu), an
[`<XrFollow>`](./XrFollow) HUD or anywhere in the scene, or nested in
another panel.

```vue
<XrHandMenu hand="left">
  <XrNotificationCenter :width="320" :max-height="200" />
</XrHandMenu>
```

Pressing an entry marks it read (unread ones are highlighted), the cross
removes it, the check marks all read, and "Clear" empties the history. The
history keeps the newest 50 (`useXrNotify().max`). It takes the layout props
of [`<XrPanel>`](./XrPanel) (`width`, `padding`, `gap`...).

## API

<!--@include: ./api/XrNotificationCenter.md-->
