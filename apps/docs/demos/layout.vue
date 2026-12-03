<script setup lang="ts">
import { ref } from 'vue'
import { XrBox, XrPanel, XrSlider, XrText } from 'vue-xr-ui'

const volume = ref(40)
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="420" :gap="4">
    <XrBox direction="row" justify="space-between" align="center" :gap="3">
      <XrText variant="label">Volume</XrText>
      <XrSlider v-model="volume" :ui="{ flexGrow: 1 }" />
      <XrText muted>{{ volume }}</XrText>
    </XrBox>
    <XrBox direction="row" :gap="3">
      <XrPanel variant="sunken" :padding="4" :grow="1"><XrText muted>grow 1</XrText></XrPanel>
      <XrPanel variant="sunken" :padding="4" :grow="2"><XrText muted>grow 2</XrText></XrPanel>
    </XrBox>
  </XrPanel>
</template>
