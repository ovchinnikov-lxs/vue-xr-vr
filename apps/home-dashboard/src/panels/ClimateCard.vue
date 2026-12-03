<script setup lang="ts">
import { computed } from 'vue'
import { Thermometer } from 'lucide'
import { XrBox, XrIcon, XrNumberInput, XrPanel, XrSelect, XrText } from 'vue-xr-ui'
import { home } from '../home/context'
import { friendlyName, type EntityState } from '../home/types'

const props = defineProps<{ entity: EntityState }>()

const a = computed(() => props.entity.attributes)
const unit = computed(() => (a.value.temperature_unit as string | undefined) ?? '°C')
const modes = computed(() => ((a.value.hvac_modes as string[] | undefined) ?? []).map((m) => ({ label: m[0]!.toUpperCase() + m.slice(1), value: m })))
const target = computed(() => a.value.temperature as number | undefined)
const current = computed(() => a.value.current_temperature as number | undefined)

const setTarget = (value: number) => home.call('climate', 'set_temperature', props.entity.entity_id, { temperature: value })
const setMode = (value: unknown) => home.call('climate', 'set_hvac_mode', props.entity.entity_id, { hvac_mode: value })
</script>

<template>
  <XrPanel variant="sunken" :padding="4" :gap="3">
    <XrBox direction="row" align="center" justify="space-between">
      <XrBox direction="row" align="center" :gap="2">
        <XrIcon :icon="Thermometer" muted />
        <XrText variant="label">{{ friendlyName(entity) }}</XrText>
      </XrBox>
      <XrText variant="title">{{ current != null ? `${current.toFixed(1)}${unit}` : '—' }}</XrText>
    </XrBox>
    <XrBox direction="row" align="center" justify="space-between" :gap="3">
      <XrNumberInput
        v-if="target != null"
        :name="`target-${entity.entity_id}`"
        :model-value="target"
        :min="(a.min_temp as number) ?? 7"
        :max="(a.max_temp as number) ?? 35"
        :step="(a.target_temp_step as number) ?? 0.5"
        :suffix="unit"
        :disabled="entity.state === 'off'"
        @change="setTarget"
      />
      <XrSelect
        v-if="modes.length"
        :name="`mode-${entity.entity_id}`"
        :model-value="entity.state"
        :options="modes"
        :ui="{ width: 150 }"
        @change="setMode"
      />
    </XrBox>
  </XrPanel>
</template>
