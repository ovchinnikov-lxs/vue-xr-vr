<script setup lang="ts">
import { computed, ref } from 'vue'
import { XrButton, XrListItem, XrPanel, XrTable, XrText, XrVirtualList, type XrTableColumn, type XrTableExposed, type XrTableSort, type XrVirtualRange } from 'vue-xr-ui'

// Data (#88): a 10 000-row table and a 5 000-item list; only the rows in view exist.
const rooms = ['Kitchen', 'Hall', 'Bedroom', 'Bath', 'Office', 'Garage']
const sensors = Array.from({ length: 10_000 }, (_, i) => ({
  id: i + 1,
  name: `Sensor ${i + 1}`,
  room: rooms[i % rooms.length]!,
  // Deterministic "readings" so the tests know what sorting gives.
  temp: Math.round((18 + ((i * 37) % 90) / 10) * 10) / 10,
  status: i % 7 === 0 ? 'Offline' : 'OK',
}))
const columns: XrTableColumn<(typeof sensors)[number]>[] = [
  { key: 'name', label: 'Sensor', sortable: true },
  { key: 'room', label: 'Room', sortable: true },
  { key: 'temp', label: 'Temp', width: 110, align: 'right', sortable: true, format: (v) => `${(v as number).toFixed(1)} °C` },
  { key: 'status', label: 'Status', width: 110 },
]
const sort = ref<XrTableSort | null>(null)
const selected = ref<PropertyKey | null>(null)
const range = ref<XrVirtualRange>({ start: 0, end: 0 })
const table = ref<XrTableExposed>()
const sortText = computed(() => (sort.value ? `${sort.value.key} ${sort.value.direction}` : 'none'))

const events = Array.from({ length: 5000 }, (_, i) => ({ id: i, label: `Event ${i + 1}`, description: i % 3 === 0 ? 'Door opened' : i % 3 === 1 ? 'Light on' : 'Motion' }))
const picked = ref('none')
</script>

<template>
  <!-- An XrPanel, not an XrWindow, until #90: in a nested panel the texts next to the table stretch. -->
  <XrPanel name="data-window" :position="[-0.12, 1.32, -1.05]" :width="620" :gap="3" :padding="5">
    <XrText name="title" variant="title">Sensors</XrText>
    <XrTable
      ref="table"
      v-model:sort="sort"
      v-model:selected="selected"
      name="sensors"
      :columns="columns"
      :rows="sensors"
      :max-height="300"
      striped
      @range="(r) => (range = r)"
    />
    <XrText name="table-status" variant="caption" muted>{{ `Selected: ${String(selected ?? 'none')} • Sort: ${sortText} • Rows ${range.start + 1}-${range.end} of ${sensors.length}` }}</XrText>
    <XrButton name="jump" variant="secondary" @click="table?.scrollToIndex(4999, 'start')">Jump to 5000</XrButton>
  </XrPanel>

  <XrPanel name="events-panel" :position="[0.62, 1.38, -0.92]" :rotation="[0, -0.45, 0]" :width="300" :gap="2" :padding="4">
    <XrText variant="label">Event log</XrText>
    <XrVirtualList name="events" :items="events" :item-height="56" :max-height="280">
      <template #default="{ item }">
        <XrListItem
          :name="`event-${(item as (typeof events)[number]).id}`"
          :label="(item as (typeof events)[number]).label"
          :description="(item as (typeof events)[number]).description"
          @click="picked = (item as (typeof events)[number]).label"
        />
      </template>
    </XrVirtualList>
    <XrText name="event-status" variant="caption" muted>{{ `Picked: ${picked}` }}</XrText>
  </XrPanel>
</template>
