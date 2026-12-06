<script setup lang="ts">
import { computed, reactive } from 'vue'
import { XrBox, XrButton, XrKeyboard, XrProgress, XrRadioGroup, XrText, XrTextField, XrWindow, useXrTheme } from 'vue-xr-ui'
import { home } from '../home/context'
import { loadConnection, saveConnection, type Connection } from '../home/useHome'

const emit = defineEmits<{ connected: [] }>()
const theme = useXrTheme()

const form = reactive<Connection>(loadConnection())
const sources = [
  { label: 'Demo home', value: 'demo', description: 'Three rooms that live in this page' },
  { label: 'Home Assistant', value: 'home-assistant', description: 'Your own, with a long-lived access token' },
]
const ready = computed(() => form.source === 'demo' || (form.url.trim() !== '' && form.token.trim() !== ''))

async function connect() {
  saveConnection({ ...form })
  await home.connect({ ...form })
  if (home.status.value === 'connected') emit('connected')
}
</script>

<template>
  <XrWindow name="connect" :position="[0, 1.35, -0.9]" :width="720" :padding="5" :gap="4">
    <XrText variant="headline">Connect your home</XrText>
    <XrRadioGroup v-model="form.source" name="source" :options="sources" />
    <template v-if="form.source === 'home-assistant'">
      <XrText variant="label">Address</XrText>
      <XrTextField v-model="form.url" name="ha-url" placeholder="https://homeassistant.local:8123" />
      <XrText variant="label">Access token</XrText>
      <XrTextField v-model="form.token" name="ha-token" type="password" placeholder="Profile → Security → Long-lived tokens" @submit="connect" />
      <XrText variant="caption" muted>The token stays in this browser. From an https page, Home Assistant must be on https too.</XrText>
    </template>
    <XrProgress v-if="home.status.value === 'connecting'" indeterminate label="Connecting…" />
    <XrText v-if="home.status.value === 'error'" name="connect-error" :color="theme.colors.danger">{{ home.error.value }}</XrText>
    <XrBox direction="row" justify="flex-end" :gap="3">
      <XrButton name="connect-button" :disabled="!ready || home.status.value === 'connecting'" @click="connect">Connect</XrButton>
    </XrBox>
    <XrKeyboard v-if="form.source === 'home-assistant'" :voice="false" />
  </XrWindow>
</template>
