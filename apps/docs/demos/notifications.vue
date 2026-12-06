<script setup lang="ts">
import { ref } from 'vue'
import { XrBox, XrButton, XrNotificationCenter, XrPanel, XrText, XrToaster, useXrNotify } from 'vue-xr-ui'

const { notify } = useXrNotify()
let fail = true
const saves = ref(0)
function save() {
  if (fail) {
    fail = false
    notify({ id: 'save', type: 'error', title: 'Save failed', text: 'The server did not answer.', action: { label: 'Retry', onPress: save } })
    return
  }
  saves.value++
  notify({ type: 'success', title: 'Saved', text: `Version ${saves.value}` })
}
function failSave() {
  fail = true
  save()
}
</script>

<template>
  <XrPanel :position="[-0.3, 1.5, -1.1]" :width="360" :gap="3">
    <XrText variant="title">Document</XrText>
    <XrText variant="caption" muted>The first save fails. Its toast keeps Retry until you press it.</XrText>
    <XrBox direction="row" :gap="2">
      <XrButton size="sm" @click="save">Save</XrButton>
      <XrButton variant="secondary" size="sm" @click="failSave">Fail</XrButton>
      <XrButton variant="ghost" size="sm" @click="notify({ title: 'Hello', text: 'Closes once seen' })">Info</XrButton>
    </XrBox>
  </XrPanel>
  <XrNotificationCenter :position="[0.32, 1.42, -1.1]" :width="340" :max-height="220" />
  <XrToaster :duration="3000" />
</template>
