<script setup lang="ts">
import { XrPanel, XrText } from 'vue-xr-ui'
</script>

<template>
  <XrPanel :position="[0, 1.45, -1]" :width="420" :gap="2">
    <XrText variant="headline">Headline</XrText>
    <XrText variant="title">Title</XrText>
    <XrText variant="label">Label</XrText>
    <XrText>Body text wraps to the panel's width. Привет, мир.</XrText>
    <XrText variant="caption" muted>Caption, muted</XrText>
  </XrPanel>
</template>
