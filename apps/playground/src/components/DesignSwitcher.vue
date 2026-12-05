<script setup lang="ts">
// Five complete looks for every component in the scene. A preset is only a
// theme object (colours, radii, type, per-component styles), so switching
// one restyles everything without touching a single component.
import { XrPanel, XrRadioGroup, XrText } from 'vue-xr-ui'

export type Design = 'default' | 'neon' | 'glass' | 'brutal' | 'clay'
const design = defineModel<Design>({ required: true })
const options = [
  { label: 'Default', value: 'default', description: 'Built-in dark or light' },
  { label: 'Neon', value: 'neon', description: 'Outlines and glow' },
  { label: 'Glass', value: 'glass', description: 'Frosted, pill-shaped' },
  { label: 'Brutal', value: 'brutal', description: 'Ink, paper, hard shadows' },
  { label: 'Clay', value: 'clay', description: 'Soft, raised, deep press' },
]
</script>

<template>
  <XrPanel name="design-panel" :position="[-0.58, 1.45, -0.95]" :rotation="[0, 0.5, 0]" :width="260" :gap="3">
    <XrText variant="title">Design</XrText>
    <XrText variant="caption" muted>Same components, another theme.</XrText>
    <XrRadioGroup v-model="design" name="design" :options="options" />
  </XrPanel>
</template>
