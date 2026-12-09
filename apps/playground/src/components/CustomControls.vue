<script setup lang="ts">
// Controls with a look of their own, built only from the headless
// composables: same input (mouse, ray, pinch, poke), keys and focus as the
// built-in ones, none of their visuals. They sit in a scrolling XrList; the
// select's options float over it in an XrPopupLayer instead of being
// clipped by it.
import { computed, ref, useTemplateRef } from 'vue'
import { XrBox, XrList, XrPopupLayer, XrText, useXrCheckbox, useXrSelect, useXrSlider } from 'vue-xr-ui'

const notify = ref(false)
const notifyBox = useTemplateRef('notifyBox')
const checkbox = useXrCheckbox({ target: notifyBox, modelValue: notify, onUpdate: (v) => (notify.value = v), radius: 6 })

const level = ref(30)
const levelBox = useTemplateRef('levelBox')
const slider = useXrSlider({ target: levelBox, modelValue: level, step: 10, onUpdate: (v) => (level.value = v), radius: 4, ringInside: true })

const speeds = [
  { label: 'Slow', value: 'slow' },
  { label: 'Normal', value: 'normal' },
  { label: 'Fast', value: 'fast' },
]
const speed = ref<string>('normal')
// Typed by hand: useXrSelect is generic, so inferring these from the
// template (which reads `select`) would go in a circle.
const speedTrigger = useTemplateRef<object | null>('speedTrigger')
const speedList = useTemplateRef<object | null>('speedList')
const select = useXrSelect({
  target: speedTrigger,
  inside: [speedList],
  modelValue: speed,
  options: speeds,
  onUpdate: (v) => (speed.value = v),
  radius: 6,
})
const speedLabel = computed(() => select.selected.value?.label ?? 'Pick one')
</script>

<template>
  <XrList name="custom-list" :max-height="240" :gap="3">
    <XrText variant="title">Own look</XrText>

    <XrBox direction="row" align="center" :gap="3">
      <XrBox
        ref="notifyBox"
        name="custom-check"
        direction="row"
        align="center"
        :ui="{
          ...checkbox.handlers,
          width: 64,
          height: 36,
          padding: 4,
          borderRadius: 6,
          justifyContent: notify ? 'flex-end' : 'flex-start',
          backgroundColor: notify ? '#16a34a' : '#3f3f46',
          cursor: 'pointer',
        }"
      >
        <XrBox :ui="{ width: 28, height: 28, borderRadius: 4, backgroundColor: '#fafafa' }" />
      </XrBox>
      <XrText>{{ notify ? 'Custom: on' : 'Custom: off' }}</XrText>
    </XrBox>

    <XrBox direction="row" align="center" :gap="3">
      <XrBox
        ref="levelBox"
        name="custom-slider"
        direction="row"
        :ui="{ ...slider.handlers, width: 200, height: 40, borderRadius: 4, backgroundColor: '#27272a', overflow: 'hidden', cursor: 'pointer' }"
      >
        <XrBox :ui="{ width: `${slider.fraction.value * 100}%`, height: '100%', backgroundColor: slider.dragging.value ? '#f59e0b' : '#d97706' }" />
      </XrBox>
      <XrText>Custom level: {{ slider.value.value }}</XrText>
    </XrBox>

    <XrBox
      ref="speedTrigger"
      name="custom-select"
      direction="row"
      align="center"
      justify="space-between"
      :ui="{ ...select.triggerHandlers, height: 44, paddingX: 12, borderRadius: 6, borderWidth: 2, borderColor: select.open.value ? '#d97706' : '#52525b', cursor: 'pointer' }"
    >
      <XrText>Speed: {{ speedLabel }}</XrText>
      <XrText muted>{{ select.open.value ? '↑' : '↓' }}</XrText>
    </XrBox>
    <XrPopupLayer
      ref="speedList"
      :anchor="speedTrigger"
      :open="select.open.value"
      :ui="{ gap: 4 }"
      @anchor-hidden="select.setOpen(false)"
    >
      <XrBox
        v-for="option in speeds"
        :key="option.value"
        :name="`custom-speed-${option.value}`"
        :ui="{
          ...select.optionHandlers(option),
          height: 40,
          paddingX: 12,
          justifyContent: 'center',
          borderRadius: 6,
          backgroundColor: option.value === speed ? '#78350f' : '#27272a',
          hover: { backgroundColor: '#92400e' },
          cursor: 'pointer',
        }"
      >
        <XrText>{{ option.label }}</XrText>
      </XrBox>
    </XrPopupLayer>
  </XrList>
</template>
