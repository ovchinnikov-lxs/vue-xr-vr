# <code>&lt;XrPopover&gt;</code>

A floating panel that opens at what it wraps, or at any 3D object: a
context menu, a few settings for one item, details on a lamp you pressed.

<LiveDemo demo="contextual" />

## At UI

Wrap the control that opens it; the panel's content goes in the `content`
slot, which gets `close()`:

```vue
<XrPopover v-model:open="menu" placement="right">
  <XrButton :icon="Ellipsis" variant="ghost" />
  <template #content="{ close }">
    <XrListItem label="Rename" @click="rename(), close()" />
    <XrListItem label="Delete" @click="remove(), close()" />
  </template>
</XrPopover>
```

A press on what it wraps opens and closes it (`:toggle="false"` leaves that
to `v-model:open`). It closes on a press anywhere outside it, on Escape, and
when what it wraps is hidden or scrolled away; `close` says why. Like
[`<XrSelect>`](./XrSelect)'s list it is a layout root of its own: drawn over
the UI around it, not clipped by a scrolling list, and it moves with a
window that is carried.

## At a 3D object

Pass the object as `target` and place the popover anywhere in the scene.
It opens beside the object's bounding box (`placement`), faces the viewer
and keeps its angular size at any distance. Open it from the object's own
pointer event:

```vue
<TresMesh ref="lamp">…</TresMesh>
<XrPopover v-model:open="lampOpen" :target="lamp" placement="top">
  <template #content>…</template>
</XrPopover>
```

```ts
watch(lamp, (mesh) => mesh?.addEventListener('pointerup', () => (lampOpen.value = true)))
```

Use `pointerup`, not `click`: `@pmndrs/pointer-events` drops a `click`
whose release comes later than 300 ms, which loses slow pinches.

## API

<!--@include: ./api/XrPopover.md-->
