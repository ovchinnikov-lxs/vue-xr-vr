<script setup lang="ts">
import { ref } from 'vue'
import { lightTheme, XrBox, XrButton, XrPanel, XrText, XrThemeProvider, XrToggle } from 'vue-xr-ui'

const on = ref(true)
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="600" :gap="4">
    <XrBox direction="row" :gap="3">
      <XrButton>Default</XrButton>
      <XrThemeProvider accent="#22c55e"><XrButton>Green accent</XrButton></XrThemeProvider>
      <XrThemeProvider accent="#f43f5e"><XrButton>Rose accent</XrButton></XrThemeProvider>
    </XrBox>
    <XrThemeProvider :theme="lightTheme" accent="#7c3aed">
      <XrPanel variant="raised" :padding="4" :gap="3">
        <XrText variant="label">A light card in a dark window</XrText>
        <XrToggle v-model="on">Notifications</XrToggle>
      </XrPanel>
    </XrThemeProvider>
  </XrPanel>
</template>
