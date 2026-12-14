<script setup lang="ts">
// Reports to the smoke test that the frame loop runs and the panel is in the
// scene. useXrFrame and useXrTheme are auto-imported by the module.
import { useTres } from '@tresjs/core'

declare global {
  interface Window {
    __smoke?: { frames: number; objects: number; theme: string }
  }
}

const { scene } = useTres()
const theme = useXrTheme()
const state = { frames: 0, objects: 0, theme: theme.value.name }
window.__smoke = state
useXrFrame(() => {
  state.frames++
  let n = 0
  scene.value.traverse(() => n++)
  state.objects = n
})
</script>

<template>
  <TresGroup />
</template>
