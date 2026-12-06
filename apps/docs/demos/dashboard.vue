<script setup lang="ts">
import { ref } from 'vue'
import { XrArc, XrButton, XrFollow, XrHandMenu, XrNotificationCenter, XrPanel, XrText, XrToaster, XrToggle, useXrNotify } from 'vue-xr-ui'

const { notify } = useXrNotify()
const rooms = ref([
  { name: 'Kitchen', on: true },
  { name: 'Living room', on: false },
  { name: 'Bedroom', on: false },
])
let flaky = true
function toggle(room: { name: string; on: boolean }) {
  // The first switch fails, like a bulb out of range: the error stays with Retry.
  if (flaky) {
    flaky = false
    notify({ id: room.name, type: 'error', title: 'Not done', text: `${room.name} did not answer.`, action: { label: 'Retry', onPress: () => toggle(room) } })
    return
  }
  room.on = !room.on
  notify({ id: room.name, type: 'success', title: room.name, text: room.on ? 'On' : 'Off' })
}
</script>

<template>
  <XrArc :radius="1.3" :height="1.45">
    <XrPanel v-for="room in rooms" :key="room.name" :width="240" :padding="4" :gap="3">
      <XrText variant="title">{{ room.name }}</XrText>
      <XrToggle :model-value="room.on" @update:model-value="toggle(room)">Lights</XrToggle>
    </XrPanel>
  </XrArc>
  <XrFollow :distance="0.75" :height="-0.4">
    <XrPanel :padding="3" direction="row" :gap="2" align="center">
      <XrText variant="label">Demo home</XrText>
      <XrButton size="sm" variant="ghost" @click="notify({ title: 'Hello' })">Ping</XrButton>
    </XrPanel>
  </XrFollow>
  <XrHandMenu hand="left">
    <XrNotificationCenter :width="300" :max-height="180" :padding="3" />
  </XrHandMenu>
  <XrToaster />
</template>
