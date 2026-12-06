<script setup lang="ts">
import { ref } from 'vue'
import { XrArc, XrButton, XrPanel, XrText } from 'vue-xr-ui'

const rooms = ref(['Kitchen', 'Living room', 'Bedroom'])
const add = () => rooms.value.push(`Room ${rooms.value.length + 1}`)
</script>

<template>
  <XrArc :radius="1.3" :height="1.45" :spacing="0.06">
    <XrPanel v-for="room in rooms" :key="room" :width="260" :padding="4" :gap="2">
      <XrText variant="title">{{ room }}</XrText>
      <XrText variant="caption" muted>Same distance from your eyes as its neighbours.</XrText>
    </XrPanel>
  </XrArc>
  <XrPanel :position="[0, 1.05, -1]" :padding="3">
    <XrButton size="sm" @click="add">Add a room</XrButton>
  </XrPanel>
</template>
