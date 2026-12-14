<script setup lang="ts">
import { ref } from 'vue'
import { XrPanel, XrTable, XrText, type XrTableColumn, type XrTableSort } from 'vue-xr-ui'

const rooms = ['Kitchen', 'Hall', 'Bedroom', 'Bath', 'Office']
const sensors = Array.from({ length: 10_000 }, (_, i) => ({
  id: i + 1,
  name: `Sensor ${i + 1}`,
  room: rooms[i % rooms.length]!,
  temp: 18 + ((i * 37) % 90) / 10,
}))
type Sensor = (typeof sensors)[number]
const columns: XrTableColumn<Sensor>[] = [
  { key: 'name', label: 'Sensor', sortable: true },
  { key: 'room', label: 'Room', sortable: true },
  { key: 'temp', label: 'Temp', width: 110, align: 'right', sortable: true, format: (v) => `${(v as number).toFixed(1)} °C` },
]
const sort = ref<XrTableSort | null>(null)
const selected = ref<PropertyKey | null>(null)
</script>

<template>
  <XrPanel :position="[0, 1.42, -1]" :width="520" :gap="3">
    <XrTable v-model:sort="sort" v-model:selected="selected" :columns="columns" :rows="sensors" :max-height="260" striped />
    <XrText variant="caption" muted>{{ `Selected: ${String(selected ?? 'none')} • 10 000 rows, only the ones in view exist` }}</XrText>
  </XrPanel>
</template>
