# <code>&lt;XrArc&gt;</code>

Panels side by side on an arc around the viewer, each turned to face them,
so every panel is the same distance from the eyes. The curved row of
spatial UI (Android XR's curved `SpatialRow`); the demo app lays out its
rooms with it.

<LiveDemo demo="arc" />

## Usage

```vue
<XrArc :radius="1.3" :height="1.35">
  <XrWindow v-for="room in rooms" :key="room.id" :name="room.id">...</XrWindow>
</XrArc>
```

- Children are root panels and windows (or any three.js object) **without
  a `position`**. They go left to right in the order they were added.
- `radius` is the distance from the arc's own position (where the viewer
  stands, the floor by default) to the panels; `height` the height of the
  panel centres; `spacing` the gap between neighbours along the arc. Move or
  turn the whole arc with `position` / `rotation`.
- `facing="center"` (default) turns each panel to the centre;
  `facing="forward"` keeps them all facing the same way.
- It re-arranges when a child is added, removed, shown, hidden or changes
  width, and emits `arrange` with the count.
- A window the user carries somewhere else leaves the arc and stays where
  it was put; so does an anchored window once its anchor is found, and one
  moved by [`useXrWorkspace()`](../reference/composables#usexrworkspace).

Keep the arc in a comfortable field of view: around 1 to 1.5 m away and
within about 60° to each side, so the outer panels don't need a turn of
the body ([Meta: spatial UI](https://developers.meta.com/horizon/design/),
[Android XR: spatial panels](https://developer.android.com/design/ui/xr)).

## API

<!--@include: ./api/XrArc.md-->
