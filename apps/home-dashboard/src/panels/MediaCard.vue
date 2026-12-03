<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Music, Pause, Play, SkipBack, SkipForward } from 'lucide'
import { XrBox, XrButton, XrIcon, XrPanel, XrProgress, XrSlider, XrText } from 'vue-xr-ui'
import { home } from '../home/context'
import { friendlyName, type EntityState } from '../home/types'

const props = defineProps<{ entity: EntityState }>()

const a = computed(() => props.entity.attributes)
const playing = computed(() => props.entity.state === 'playing')
const off = computed(() => ['off', 'unavailable', 'standby'].includes(props.entity.state))
const title = computed(() => (a.value.media_title as string | undefined) ?? (off.value ? 'Off' : 'Nothing playing'))
const artist = computed(() => (a.value.media_artist as string | undefined) ?? '')
const duration = computed(() => (a.value.media_duration as number | undefined) ?? 0)

const fromState = () => Math.round(((a.value.volume_level as number | undefined) ?? 0) * 100)
const volume = ref(fromState())
let dragging = false
watch(() => a.value.volume_level, () => {
  if (!dragging) volume.value = fromState()
})

const id = () => props.entity.entity_id
const service = (name: string, data?: Record<string, unknown>) => home.call('media_player', name, id(), data)
function onDrag(value: number) {
  dragging = true
  volume.value = value
}
async function onRelease(value: number) {
  await service('volume_set', { volume_level: value / 100 })
  dragging = false
}
</script>

<template>
  <XrPanel variant="sunken" :padding="4" :gap="3">
    <XrBox direction="row" align="center" :gap="2">
      <XrIcon :icon="Music" muted />
      <XrText variant="label">{{ friendlyName(entity) }}</XrText>
    </XrBox>
    <XrBox :gap="1">
      <XrText variant="title" :name="`title-${entity.entity_id}`">{{ title }}</XrText>
      <XrText v-if="artist" muted>{{ artist }}</XrText>
    </XrBox>
    <XrProgress v-if="duration" :value="(a.media_position as number) ?? 0" :max="duration" :size="4" />
    <XrBox direction="row" align="center" justify="space-between" :gap="3">
      <XrBox direction="row" :gap="2">
        <XrButton :name="`prev-${entity.entity_id}`" variant="ghost" size="sm" :icon="SkipBack" :disabled="off" @click="service('media_previous_track')" />
        <XrButton :name="`play-${entity.entity_id}`" size="sm" :icon="playing ? Pause : Play" :disabled="off" @click="service(playing ? 'media_pause' : 'media_play')" />
        <XrButton :name="`next-${entity.entity_id}`" variant="ghost" size="sm" :icon="SkipForward" :disabled="off" @click="service('media_next_track')" />
      </XrBox>
      <XrSlider
        :name="`volume-${entity.entity_id}`"
        :model-value="volume"
        :width="180"
        :disabled="off"
        @update:model-value="onDrag"
        @change="onRelease"
      />
    </XrBox>
  </XrPanel>
</template>
