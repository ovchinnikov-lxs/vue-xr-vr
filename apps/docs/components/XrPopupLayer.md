# <code>&lt;XrPopupLayer&gt;</code>

Floats its content at another element, the way `<XrSelect>` floats its
list: the building block for a select, a menu or a picker with your own
look. It has no look of its own and no open state: you decide what it
shows and when.

<LiveDemo demo="custom-look" />

## A select of your own

Pair it with [`useXrSelect`](/guide/custom-look#_3-headless-composables): the
trigger is any `<XrBox>`, the options go in the layer, and the layer's
template ref goes in `inside`, so a press on an option is not a press
outside.

```vue
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { XrBox, XrList, XrPopupLayer, XrText, useXrSelect } from 'vue-xr-ui'

const speeds = [
  { label: 'Slow', value: 'slow' },
  { label: 'Fast', value: 'fast' },
]
const speed = ref('slow')
const trigger = useTemplateRef<object | null>('trigger')
const list = useTemplateRef<object | null>('list')
const select = useXrSelect({ target: trigger, inside: [list], modelValue: speed, options: speeds, onUpdate: (v) => (speed.value = v) })
</script>

<template>
  <XrList :max-height="240">
    <!-- …other rows… -->
    <XrBox ref="trigger" :ui="{ ...select.triggerHandlers, height: 44, paddingX: 12, borderWidth: 2 }">
      <XrText>Speed: {{ select.selected.value?.label }}</XrText>
    </XrBox>
    <XrPopupLayer ref="list" :anchor="trigger" :open="select.open.value" :ui="{ gap: 4 }" @anchor-hidden="select.setOpen(false)">
      <XrBox v-for="o in speeds" :key="o.value" :ui="{ ...select.optionHandlers(o), height: 40, paddingX: 12 }">
        <XrText>{{ o.label }}</XrText>
      </XrBox>
    </XrPopupLayer>
  </XrList>
</template>
```

## How it is placed

The content is a layout root of its own, placed every frame at the
`anchor`: on its `placement` side, `gap` away, and `lift` towards the
viewer. That is why it

- is not clipped by a scrolling `<XrList>` or an `overflow: hidden` box
  around the anchor, the way a child of the anchor would be;
- is drawn over the UI around it, and over a dialog when it is in one,
  and takes pointers first where it overlaps it;
- moves with a window that is carried.

Above or below the anchor it is as wide as the anchor and starts at its
left edge (`match-width`, a select's list); `:match-width="false"` keeps
its own width, centred. Left or right, it is centred on the anchor.

Put it anywhere inside the `<XrScene>`: next to its anchor reads best, and
it takes no room in the layout there. When the anchor is hidden or scrolled
out of view while open, the layer hides and emits `anchor-hidden`: close
your state there. For a ready-made floating panel that also opens and
closes by itself, use [`<XrPopover>`](./XrPopover).

## API

<!--@include: ./api/XrPopupLayer.md-->
