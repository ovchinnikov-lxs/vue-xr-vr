<script setup lang="ts">
import { ref } from 'vue'
import { XrBox, XrButton, XrHandMenu, XrNotificationCenter, XrPanel, XrSessionMenu, XrText, XrToaster, XrToggle, useXrNotify } from 'vue-xr-ui'

// Notifications (#76): a save that can fail, with Retry in the toast and in the history.
const { notify, unread } = useXrNotify()
const failNext = ref(true)
const saves = ref(0)
function save() {
  if (failNext.value) {
    failNext.value = false
    notify({ id: 'save-error', type: 'error', title: 'Save failed', text: 'The server did not answer.', action: { label: 'Retry', onPress: save } })
    return
  }
  saves.value++
  notify({ id: `saved-${saves.value}`, type: 'success', title: 'Saved', text: `Version ${saves.value}` })
}
function failSave() {
  failNext.value = true
  save()
}
const followToasts = ref(true)
const menuOpen = ref(false)
</script>

<template>
  <TresAmbientLight :intensity="0.6" />
  <TresGridHelper :args="[10, 20, '#2a2d36', '#1b1d24']" />

  <XrPanel name="notify-demo" :position="[-0.62, 1.4, -1.05]" :rotation="[0, 0.45, 0]" :width="360" :gap="3">
    <XrText variant="title">Notifications</XrText>
    <XrText variant="caption" muted>The first save fails: its toast keeps Retry until you press it.</XrText>
    <XrBox direction="row" :gap="2">
      <XrButton name="save" size="sm" @click="save">Save</XrButton>
      <XrButton name="fail" variant="secondary" size="sm" @click="failSave">Fail</XrButton>
      <XrButton name="info" variant="ghost" size="sm" @click="notify({ id: 'hello', title: 'Hello', text: 'Closes once seen' })">Info</XrButton>
    </XrBox>
    <XrToggle v-model="followToasts" name="follow-toasts">Toasts follow me</XrToggle>
    <XrText variant="caption" name="saves">Saved {{ saves }} times, {{ unread }} unread</XrText>
  </XrPanel>

  <XrNotificationCenter name="center" :position="[-0.62, 0.95, -1.05]" :rotation="[0, 0.45, 0]" :width="360" :max-height="200" />

  <XrToaster name="toaster" :follow="followToasts" :duration="2500" />

  <XrHandMenu hand="left" @open="menuOpen = true" @close="menuOpen = false">
    <XrNotificationCenter name="hand-center" :width="300" :max-height="180" :padding="3" />
  </XrHandMenu>
  <XrSessionMenu :gesture="!menuOpen" />
</template>
