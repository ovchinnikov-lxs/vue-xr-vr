<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { XrBox, XrSlider, XrToggle } from 'vue-xr-ui'
import { home } from '../home/context'
import { friendlyName, type EntityState } from '../home/types'

const props = defineProps<{ entity: EntityState }>()

const on = computed(() => props.entity.state === 'on')
const dimmable = computed(() => {
  const modes = props.entity.attributes.supported_color_modes as string[] | undefined
  return !!modes && !modes.every((m) => m === 'onoff')
})
const fromState = () => Math.round((((props.entity.attributes.brightness as number | undefined) ?? 255) / 255) * 100)

// The slider shows the user's drag, not the state echoing back behind it.
const brightness = ref(fromState())
let dragging = false
watch(
  () => props.entity.attributes.brightness,
  () => {
    if (!dragging) brightness.value = fromState()
  },
)

function onDrag(value: number) {
  dragging = true
  brightness.value = value
}
async function onRelease(value: number) {
  await home.call('light', 'turn_on', props.entity.entity_id, { brightness_pct: value })
  dragging = false
}
const toggle = (value: boolean) => home.call('light', value ? 'turn_on' : 'turn_off', props.entity.entity_id)
</script>

<template>
  <XrBox direction="row" align="center" justify="space-between" :gap="3">
    <XrToggle :name="`toggle-${entity.entity_id}`" :model-value="on" :label="friendlyName(entity)" @update:model-value="toggle" />
    <XrSlider
      v-if="dimmable"
      :name="`brightness-${entity.entity_id}`"
      :model-value="brightness"
      :min="1"
      :max="100"
      :width="200"
      :disabled="!on"
      @update:model-value="onDrag"
      @change="onRelease"
    />
  </XrBox>
</template>
