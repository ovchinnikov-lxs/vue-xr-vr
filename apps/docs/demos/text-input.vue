<script setup lang="ts">
import { ref } from 'vue'
import { XrKeyboard, XrPanel, XrText, XrTextField } from 'vue-xr-ui'

const message = ref('')
const sent = ref('')
</script>

<template>
  <XrPanel :position="[0, 1.45, -1.35]" :width="720" :gap="4">
    <XrTextField v-model="message" placeholder="Tap here, then type…" @submit="sent = message; message = ''" />
    <XrText muted>Sent: {{ sent || '—' }}</XrText>
    <XrKeyboard :layouts="['en', 'ru']" enter-label="Send" :voice="false" />
  </XrPanel>
</template>
