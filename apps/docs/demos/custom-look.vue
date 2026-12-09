<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { XrBox, XrPanel, XrPopupLayer, XrSlider, XrText, useXrCheckbox, useXrSelect, useXrSlider } from 'vue-xr-ui'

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

// A select of our own: its options float in an XrPopupLayer, like XrSelect's list.
const scenes = [
  { label: 'Evening', value: 'evening' },
  { label: 'Movie', value: 'movie' },
  { label: 'Focus', value: 'focus' },
]
const scene = ref('evening')
const sceneTrigger = useTemplateRef<object | null>('sceneTrigger')
const sceneList = useTemplateRef<object | null>('sceneList')
const sceneSelect = useXrSelect({ target: sceneTrigger, inside: [sceneList], modelValue: scene, options: scenes, onUpdate: (v) => (scene.value = v), radius: 6 })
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

    <XrBox
      ref="sceneTrigger"
      direction="row"
      align="center"
      justify="space-between"
      :ui="{ ...sceneSelect.triggerHandlers, height: 48, paddingX: 14, borderRadius: 6, borderWidth: 2, borderColor: sceneSelect.open.value ? '#f59e0b' : '#52525b', cursor: 'pointer' }"
    >
      <XrText>Scene: {{ sceneSelect.selected.value?.label }}</XrText>
      <XrText muted>{{ sceneSelect.open.value ? '↑' : '↓' }}</XrText>
    </XrBox>
    <XrPopupLayer ref="sceneList" :anchor="sceneTrigger" :open="sceneSelect.open.value" :ui="{ gap: 4 }" @anchor-hidden="sceneSelect.setOpen(false)">
      <XrBox
        v-for="option in scenes"
        :key="option.value"
        :ui="{
          ...sceneSelect.optionHandlers(option),
          height: 44,
          paddingX: 14,
          justifyContent: 'center',
          borderRadius: 6,
          backgroundColor: option.value === scene ? '#78350f' : '#27272a',
          hover: { backgroundColor: '#92400e' },
          cursor: 'pointer',
        }"
      >
        <XrText>{{ option.label }}</XrText>
      </XrBox>
    </XrPopupLayer>
  </XrPanel>
</template>
