<script setup lang="ts">
import { ref } from 'vue'
import { XrBox, XrButton, XrPanel, XrText, XrWindow, useXrWorkspace } from 'vue-xr-ui'

const workspace = useXrWorkspace()
const mailOpen = ref(false)
const calendarOpen = ref(true)
</script>

<template>
  <XrWindow v-model:open="calendarOpen" name="calendar" closable :position="[-0.22, 1.5, -1.15]" :width="300" :gap="2">
    <XrText variant="title">Calendar</XrText>
    <XrText variant="caption" muted>Press a window to make it active: the others dim.</XrText>
  </XrWindow>
  <XrWindow name="notes" closable :position="[0.22, 1.5, -1.15]" :width="300" :gap="2">
    <XrText variant="title">Notes</XrText>
    <XrText variant="caption" muted>Drag the bar to move it, then Recenter.</XrText>
  </XrWindow>
  <XrWindow v-model:open="mailOpen" name="mail" closable :width="300" :gap="2">
    <XrText variant="title">Mail</XrText>
    <XrText variant="caption" muted>No position: it opens where it covers nothing.</XrText>
  </XrWindow>

  <XrPanel :position="[0, 1.05, -1]" :padding="3" :gap="2">
    <XrText variant="caption">Active: {{ workspace.active.value ?? 'none' }}</XrText>
    <XrBox direction="row" :gap="2">
      <XrButton size="sm" @click="workspace.recenter()">Recenter</XrButton>
      <XrButton size="sm" variant="secondary" @click="workspace.layout('demo')">Save</XrButton>
      <XrButton size="sm" variant="secondary" @click="workspace.restore('demo')">Restore</XrButton>
      <XrButton size="sm" variant="ghost" @click="(mailOpen = true), (calendarOpen = true)">Open all</XrButton>
    </XrBox>
  </XrPanel>
</template>
