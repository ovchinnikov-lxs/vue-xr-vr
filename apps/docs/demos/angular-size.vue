<script setup lang="ts">
import { ref } from 'vue'
import { Pause, Play, SkipBack, SkipForward } from 'lucide'
import { XrBox, XrButton, XrPanel, XrSlider, XrText } from 'vue-xr-ui'

// Moves the toolbar away instead of the viewer: the same thing to the eye.
const distance = ref(1.6)
const playing = ref(false)
</script>

<template>
  <XrPanel :position="[0, 1.55, -distance]" :gap="2" :padding="4">
    <XrBox direction="row" align="center" :gap="2">
      <XrButton variant="ghost" :icon="SkipBack" />
      <XrButton variant="ghost" :icon="playing ? Pause : Play" @click="playing = !playing" />
      <XrButton variant="ghost" :icon="SkipForward" />
    </XrBox>
    <XrBox direction="row" align="center" :gap="2">
      <XrButton variant="ghost" :icon="SkipBack" :angular-size="4" />
      <XrButton variant="ghost" :icon="playing ? Pause : Play" :angular-size="4" @click="playing = !playing" />
      <XrButton variant="ghost" :icon="SkipForward" :angular-size="4" />
    </XrBox>
  </XrPanel>
  <XrPanel :position="[0, 1.05, -0.9]" :width="380" :gap="2">
    <XrText variant="label">Toolbar distance: {{ distance.toFixed(1) }} m</XrText>
    <XrSlider v-model="distance" :min="0.8" :max="3.5" :step="0.1" />
    <XrText variant="caption" muted>Top row: fixed size, it shrinks with distance. Bottom row: angular-size 4°.</XrText>
  </XrPanel>
</template>
