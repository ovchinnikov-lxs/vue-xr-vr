# Contextual panels

Controls that belong to something: a toolbar on a window's edge, a menu at
a button, details next to an object in the room. They appear where the user
is already looking and go away on their own.

<LiveDemo demo="contextual" />

## The parts

- [`<XrOrnament>`](../components/XrOrnament): controls on a window's edge,
  floating a little in front of it. It moves with the window and hides
  with it. Use it for actions on the whole window (playback, tools, tabs).
- [`<XrPopover>`](../components/XrPopover): a panel next to a control (a
  "…" menu) or next to a 3D object (`target`), facing the viewer. It closes
  on a press outside, on Escape, or when its trigger hides.

```vue
<XrWindow :width="380">
  <XrBox direction="row" justify="space-between">
    <XrText variant="title">Track 1</XrText>
    <XrPopover placement="right">
      <XrButton variant="ghost" :icon="Ellipsis" />
      <template #content="{ close }">
        <XrListItem label="Rename" @click="rename(), close()" />
      </template>
    </XrPopover>
  </XrBox>
  <XrOrnament edge="bottom">
    <XrButton :icon="Play" />
  </XrOrnament>
</XrWindow>

<!-- lamp.addEventListener('pointerup', () => (lampOpen = true)): see XrPopover -->
<TresMesh ref="lamp">...</TresMesh>
<XrPopover v-model:open="lampOpen" :target="lamp" placement="top">
  <template #content>...</template>
</XrPopover>
```

## Guidance it follows

- Ornaments for controls tied to a window, instead of crowding the window
  ([Apple visionOS: ornaments](https://developer.apple.com/design/human-interface-guidelines/ornaments),
  Android XR orbiters).
- Popovers for short, related choices, dismissed by a press outside
  ([Apple: popovers](https://developer.apple.com/design/human-interface-guidelines/popovers)).
- Information next to the object it is about, in mixed reality
  ([Meta: mixed reality design](https://developers.meta.com/horizon/design/)).
