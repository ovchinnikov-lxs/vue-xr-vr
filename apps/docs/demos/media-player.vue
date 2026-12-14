<script setup lang="ts">
import { ref } from 'vue'
import { XrMediaPlayer, XrPanel, XrText, formatMediaTime } from 'vue-xr-ui'

const playing = ref(false)
const time = ref(0)
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="460" :gap="3">
    <XrMediaPlayer v-model:playing="playing" v-model:current-time="time" src="/media/clip.webm" loop block />
    <XrText variant="caption" muted>{{ playing ? 'Playing' : 'Paused' }} at {{ formatMediaTime(time) }}</XrText>
  </XrPanel>
</template>
