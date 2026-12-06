# <code>&lt;XrWindow&gt;</code>

A panel with a handle bar. Grab the bar with a ray, a pinch or the mouse to move the window; it turns to face you. `v-model:position` keeps where it was put, so you can save and restore a layout.

<LiveDemo demo="window" />

## Usage

```vue
<XrWindow v-model:position="position" :width="440">
  <XrText variant="title">Drag the bar below</XrText>
</XrWindow>
```

## Snapping to walls and tables

In a passthrough session on a Quest 3, `snap` makes the window stick to real surfaces from the room setup while it is carried: flat on a wall, facing into the room, or standing on a table, facing you. Pull it away to take it off.

```vue
<XrWindow snap @snap="(label) => (stuckTo = label)">...</XrWindow>
<!-- or only some surfaces -->
<XrWindow :snap="['wall', 'window']" :snap-distance="0.2">...</XrWindow>
```

`place` fires on release with the window's world position and yaw.

## Remembering where it was put

`anchor="name"` keeps the window where the user puts it down, across sessions and reloads: a persistent anchor on a Quest, so it stays on that wall even after a recentre; the saved pose elsewhere. Once placed it wins over `position`.

```vue
<XrWindow anchor="notes" snap :position="[0.5, 1.3, -1]">...</XrWindow>
```

```ts
// a "reset layout" button
useXrAnchor('notes').forget()
```

## Workspace

Every window in a scene joins its workspace ([`useXrWorkspace()`](../reference/composables#usexrworkspace)). Not a window manager: a few windows that behave as a set.

- **Active window.** The window pressed, carried or opened last is active. While more than one is open, the other `closable` windows (the ones that form a set) dim a little; a plain window, like a keyboard's, never does. Restyle that with the `inactive` part, in the theme or per window:

  ```ts
  components: { XrWindow: { parts: { inactive: { opacity: 0.6 } } } }
  ```

- **Closing.** `closable` adds a close button next to the handle. It sets `v-model:open` to false and emits `close`; `useXrWorkspace().setOpen(name, true)` opens it again.
- **Room for new windows.** A window with no `position` that opens while others are open finds a free place in front of the viewer instead of covering them.
- **Recenter and layouts.** `recenter()` brings every open window back in an arc in front of the viewer; `layout(name)` / `restore(name)` save and load where every named window is.

```vue
<script setup lang="ts">
const workspace = useXrWorkspace()
const mailOpen = ref(false)
</script>

<template>
  <XrWindow name="notes" closable :position="[0, 1.5, -1.2]">...</XrWindow>
  <XrWindow v-model:open="mailOpen" name="mail" closable>...</XrWindow>
  <XrButton @click="mailOpen = true">Mail</XrButton>
  <XrButton @click="workspace.recenter()">Recenter</XrButton>
</template>
```

Keep it to a few windows: platform guidance ([Apple visionOS](https://developer.apple.com/design/human-interface-guidelines/windows), [Meta](https://developers.meta.com/horizon/design/)) favours one main window with ornaments and popovers ([`<XrOrnament>`](./XrOrnament), [`<XrPopover>`](./XrPopover)) over many.

## API

<!--@include: ./api/XrWindow.md-->
