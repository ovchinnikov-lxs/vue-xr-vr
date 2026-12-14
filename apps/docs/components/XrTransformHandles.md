# <code>&lt;XrTransformHandles&gt;</code>

Lets the user move, turn and scale a 3D object: a model, a mesh, a group of them. Grab the object to carry it; drag a corner to scale it, a knob on a vertical edge to turn it; or hold it with both hands (or both controllers) to move, turn and scale it at once.

<LiveDemo demo="transform-handles" />

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { XrTransformHandles } from 'vue-xr-ui'

const where = ref<[number, number, number]>([0, 1.2, -0.8])
const turn = ref(0)
const size = ref(1)
</script>

<template>
  <XrTransformHandles v-model:position="where" v-model:yaw="turn" v-model:scale="size">
    <TresMesh>
      <TresBoxGeometry :args="[0.2, 0.2, 0.2]" />
      <TresMeshStandardMaterial color="#c08a4a" />
    </TresMesh>
  </XrTransformHandles>
</template>
```

## How each input works

| Input | Move | Turn | Scale |
| --- | --- | --- | --- |
| Controller | Point at it, hold the trigger, move | Drag a side knob around | Drag a corner out or in |
| Hand | Pinch it up close (or by its ray) and move | Pinch a knob and swing it | Pinch a corner and pull |
| Two hands / controllers | Both hold it: it follows the point between them | Turn the line between them | Pull them apart or together |
| Mouse | Drag it | Drag a knob sideways | Drag a corner |

- The handles show while a pointer is on the object or it is held, and for a moment after the pointer leaves, so you can reach a corner from the object. `handles="always"` keeps them on; `handles="never"` hides them (two hands still turn and scale).
- Handles are drawn small and hit with a target as large as the theme's `interaction.minTarget`, in the theme's `text` colour, `primary` while hovered or dragged.
- The object stays upright: it turns around the vertical axis only, like a model standing on a table. It turns and scales about the centre of its box.
- `movable`, `rotatable`, `scalable` switch each one off; `minScale` / `maxScale` limit the scale.
- `position`, `yaw` and `scale` are in the parent's frame. They are emitted on release (`update:*`, `end`), not every frame; a new value from the parent moves the object. The live transform is `transform()` on the component's ref.
- A hand presses 3D objects by pinching: on a plain mesh its grab pointer wins over the fingertip's poke.

## API

<!--@include: ./api/XrTransformHandles.md-->
