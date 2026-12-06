# Multi-window workspace

A few windows that work as a set: the one in use is active and the others
step back, any can be closed and reopened, all come back in front of the
user with one call, and a layout can be saved and restored. Not a window
manager: platforms advise a few windows at most.

<LiveDemo demo="workspace" />

## The parts

Every [`<XrWindow>`](../components/XrWindow#workspace) in a scene joins its
workspace; [`useXrWorkspace()`](../reference/composables#usexrworkspace)
acts on them together.

```vue
<script setup lang="ts">
const workspace = useXrWorkspace()
const mailOpen = ref(false)
</script>

<template>
  <XrWindow name="calendar" closable :position="[-0.22, 1.5, -1.15]">...</XrWindow>
  <XrWindow name="notes" closable :position="[0.22, 1.5, -1.15]">...</XrWindow>
  <!-- No position: it opens where it covers nothing. -->
  <XrWindow v-model:open="mailOpen" name="mail" closable>...</XrWindow>

  <XrHandMenu hand="left">
    <XrPanel :gap="2" :padding="3">
      <XrButton @click="workspace.recenter()">Bring windows here</XrButton>
      <XrButton @click="workspace.layout('desk')">Save layout</XrButton>
      <XrButton @click="workspace.restore('desk')">Restore layout</XrButton>
    </XrPanel>
  </XrHandMenu>
</template>
```

- **Active window**: the one pressed, carried or opened last. The other
  closable windows dim a little while more than one is open; restyle it with the theme part
  `XrWindow.inactive`.
- **Close and reopen**: `closable` adds a close button; `v-model:open` or
  `workspace.setOpen(name, open)` bring it back.
- **Recenter**: after the user walked away or turned around,
  `workspace.recenter()` puts every open window in an arc in front of them,
  left to right as they were.
- **Layouts**: `layout(name)` saves where every named window is and whether
  it is open (localStorage); `restore(name)` puts them back. For a window
  that must stay on a real wall across sessions, use `anchor` instead.

## Guidance it follows

- Prefer one main window; open more only when the user asks, and keep them
  few ([Apple visionOS: windows](https://developer.apple.com/design/human-interface-guidelines/windows)).
- Let people bring content back to them instead of hunting for it
  ([Meta: Horizon OS design](https://developers.meta.com/horizon/design/)).
- Don't build custom window chrome beyond a move handle and close
  ([Apple visionOS: windows](https://developer.apple.com/design/human-interface-guidelines/windows)).
