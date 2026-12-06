<script setup lang="ts">
import { TresCanvas } from '@tresjs/core'
import { XrEnterButton, XrScene } from 'vue-xr-ui'
import { createXrEmulator } from 'vue-xr-ui/emulator'
import Dashboard from './Dashboard.vue'
import FrameStats from './components/FrameStats.vue'

// The emulated Quest 3 runs on localhost; `?emulator` turns it on for the
// deployed site too, for visitors without a headset.
const params = new URLSearchParams(location.search)
// `?stats`: frame rate and draw calls in view, for measuring on the headset.
const stats = params.has('stats')
const emulator = createXrEmulator({ room: 'living_room', inject: params.has('emulator') ? 'always' : 'localhost' })
</script>

<template>
  <TresCanvas clear-color="#0d0f14" window-size>
    <TresPerspectiveCamera :position="[0, 1.5, 0.1]" :look-at="[0, 1.35, -1]" :fov="70" />
    <XrScene :emulator="emulator">
      <TresAmbientLight :intensity="0.8" />
      <Dashboard />
      <FrameStats v-if="stats" />
    </XrScene>
  </TresCanvas>

  <div class="overlay">
    <XrEnterButton mode="auto" />
    <a class="link" href="https://vue-xr-vr.vercel.app" rel="noopener">Component playground</a>
    <a class="link" href="https://vue-xr-ui.vercel.app" target="_blank" rel="noopener">Built with vue-xr-ui</a>
  </div>
</template>
