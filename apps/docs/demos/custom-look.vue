<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { XrBox, XrPanel, XrSlider, XrText, useXrCheckbox, useXrSlider } from 'vue-xr-ui'

// A switch of our own: square, green, no theme colours.
const lights = ref(true)
const lightsBox = useTemplateRef('lightsBox')
const lightsSwitch = useXrCheckbox({ target: lightsBox, modelValue: lights, onUpdate: (v) => (lights.value = v), radius: 6 })

// A slider of our own: a fat bar that fills, no thumb.
const warmth = ref(60)
const warmthBox = useTemplateRef('warmthBox')
const warmthSlider = useXrSlider({ target: warmthBox, modelValue: warmth, step: 5, onUpdate: (v) => (warmth.value = v), radius: 8, ringInside: true })

// The built-in slider, reshaped through `parts`.
const volume = ref(40)
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="420" :gap="4">
    <XrBox direction="row" align="center" justify="space-between">
      <XrText variant="label">Lights {{ lights ? 'on' : 'off' }}</XrText>
      <XrBox
        ref="lightsBox"
        direction="row"
        :ui="{
          ...lightsSwitch.handlers,
          width: 72,
          height: 40,
          padding: 4,
          borderRadius: 6,
          justifyContent: lights ? 'flex-end' : 'flex-start',
          backgroundColor: lights ? '#16a34a' : '#3f3f46',
          cursor: 'pointer',
        }"
      >
        <XrBox :ui="{ width: 32, height: 32, borderRadius: 4, backgroundColor: '#fafafa' }" />
      </XrBox>
    </XrBox>

    <XrText variant="label">Warmth {{ warmthSlider.value.value }}%</XrText>
    <XrBox
      ref="warmthBox"
      direction="row"
      :ui="{ ...warmthSlider.handlers, height: 48, borderRadius: 8, backgroundColor: '#27272a', overflow: 'hidden', cursor: 'pointer' }"
    >
      <XrBox :ui="{ width: `${warmthSlider.fraction.value * 100}%`, height: '100%', backgroundColor: warmthSlider.dragging.value ? '#fbbf24' : '#f59e0b' }" />
    </XrBox>

    <XrText variant="label">Volume {{ volume }}</XrText>
    <XrSlider
      v-model="volume"
      block
      :parts="{ track: { height: 4, borderWidth: 0 }, fill: { backgroundColor: '#f59e0b' }, thumb: { width: 14, borderRadius: 3, borderColor: '#f59e0b' } }"
    />
  </XrPanel>
</template>
