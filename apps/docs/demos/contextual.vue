<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { Mesh } from 'three'
import { Ellipsis, Pause, Play, SkipBack, SkipForward } from 'lucide'
import { XrBox, XrButton, XrListItem, XrOrnament, XrPopover, XrText, XrWindow } from 'vue-xr-ui'

const playing = ref(false)
const track = ref(1)
const menu = ref(false)
const last = ref('')
function act(action: string, close: () => void) {
  last.value = action
  close()
}

// A popover at a 3D object: open it from the object's own pointer event.
const cube = shallowRef<Mesh>()
const cubeOpen = ref(false)
const color = ref('#4f7cff')
const openCube = () => (cubeOpen.value = true)
watch(cube, (mesh, old) => {
  old?.removeEventListener('pointerup' as never, openCube)
  mesh?.addEventListener('pointerup' as never, openCube)
})
onBeforeUnmount(() => cube.value?.removeEventListener('pointerup' as never, openCube))
function paint(next: string, close: () => void) {
  color.value = next
  close()
}
</script>

<template>
  <XrWindow :position="[-0.15, 1.5, -1.1]" :width="380" :gap="3">
    <XrBox direction="row" align="center" justify="space-between">
      <XrText variant="title">Track {{ track }}</XrText>
      <XrPopover v-model:open="menu" placement="right">
        <XrButton variant="ghost" size="sm" :icon="Ellipsis" />
        <template #content="{ close }">
          <XrListItem label="Rename" @click="act('Renamed', close)" />
          <XrListItem label="Duplicate" @click="act('Duplicated', close)" />
          <XrListItem label="Delete" @click="act('Deleted', close)" />
        </template>
      </XrPopover>
    </XrBox>
    <XrText variant="caption" muted>{{ playing ? 'Playing' : 'Paused' }}{{ last ? ` • ${last}` : '' }}</XrText>
    <XrOrnament edge="bottom">
      <XrButton variant="ghost" size="sm" :icon="SkipBack" @click="track = Math.max(1, track - 1)" />
      <XrButton size="sm" :icon="playing ? Pause : Play" @click="playing = !playing" />
      <XrButton variant="ghost" size="sm" :icon="SkipForward" @click="track++" />
    </XrOrnament>
  </XrWindow>

  <TresMesh ref="cube" :position="[0.42, 1.35, -1.1]">
    <TresBoxGeometry :args="[0.1, 0.1, 0.1]" />
    <TresMeshBasicMaterial :color="color" />
  </TresMesh>
  <XrPopover v-model:open="cubeOpen" :target="cube" placement="top" :width="220">
    <template #content="{ close }">
      <XrText variant="label">A cube</XrText>
      <XrBox direction="row" :gap="2">
        <XrButton size="sm" variant="secondary" label="Blue" @click="paint('#4f7cff', close)" />
        <XrButton size="sm" variant="secondary" label="Pink" @click="paint('#f43f5e', close)" />
      </XrBox>
    </template>
  </XrPopover>
</template>
