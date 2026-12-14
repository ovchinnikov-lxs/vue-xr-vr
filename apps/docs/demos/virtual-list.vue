<script setup lang="ts">
import { ref } from 'vue'
import { XrListItem, XrPanel, XrText, XrVirtualList, type XrVirtualRange } from 'vue-xr-ui'

interface LogEntry {
  id: number
  title: string
  detail: string
}
const entries: LogEntry[] = Array.from({ length: 5000 }, (_, i) => ({ id: i, title: `Event ${i + 1}`, detail: ['Door opened', 'Light on', 'Motion in hall'][i % 3]! }))
const picked = ref<string>()
const range = ref<XrVirtualRange>({ start: 0, end: 0 })
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="420" :gap="3">
    <XrText variant="label">{{ picked ? `Picked: ${picked}` : `Rows ${range.start + 1}-${range.end} of ${entries.length}` }}</XrText>
    <XrVirtualList :items="entries" :item-height="60" :max-height="240" @range="(r) => (range = r)">
      <template #default="{ item }">
        <XrListItem
          :label="(item as LogEntry).title"
          :description="(item as LogEntry).detail"
          :selected="picked === (item as LogEntry).title"
          @click="picked = (item as LogEntry).title"
        />
      </template>
    </XrVirtualList>
  </XrPanel>
</template>
