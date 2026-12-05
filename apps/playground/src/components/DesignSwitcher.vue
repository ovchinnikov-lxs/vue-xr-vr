<script setup lang="ts">
// Four complete looks for every component in the scene. Each example design
// (src/designs) is only a theme object built with vue-xr-ui's own tools
// (colours, shaders, ornaments, motion, per-component styles), so switching
// one restyles everything without touching a single component.
import { onBeforeUnmount, ref } from 'vue'
import { XrPanel, XrRadioGroup, XrTabs, XrText } from 'vue-xr-ui'

export type Design = 'default' | 'aurora' | 'holo' | 'riso'
const design = defineModel<Design>({ required: true })
const options = [
  { label: 'Default', value: 'default', description: 'Built-in dark or light' },
  { label: 'Liquid Aurora', value: 'aurora', description: 'Flowing light, rippling glow' },
  { label: 'Holo HUD', value: 'holo', description: 'Scanlines, brackets, glitch' },
  { label: 'Riso Print', value: 'riso', description: 'Paper grain, offset inks' },
]
const short = options.map((o) => ({ label: o.value === 'default' ? 'Default' : o.label.split(' ')[o.value === 'aurora' ? 1 : 0]!, value: o.value }))

// A phone held upright sees only the window: the switcher then becomes a
// strip of tabs under it instead of a panel off to the side.
const portrait = ref(innerWidth < innerHeight)
const onResize = () => (portrait.value = innerWidth < innerHeight)
addEventListener('resize', onResize)
onBeforeUnmount(() => removeEventListener('resize', onResize))
</script>

<template>
  <XrPanel v-if="portrait" name="design-panel" :position="[0, 1.05, -0.98]" :width="480" :padding="3">
    <XrTabs v-model="design" name="design-tabs" :options="short" block />
  </XrPanel>
  <XrPanel v-else name="design-panel" :position="[-0.62, 1.45, -0.95]" :rotation="[0, 0.5, 0]" :width="290" :gap="3">
    <XrText variant="title">Design</XrText>
    <XrText variant="caption" muted>Same components, another theme.</XrText>
    <XrRadioGroup v-model="design" name="design" :options="options" />
  </XrPanel>
</template>
