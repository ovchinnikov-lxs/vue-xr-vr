<script setup lang="ts">
import { TresCanvas } from '@tresjs/core'
import { XrEnterButton, XrScene, type EmulatedRoom } from 'vue-xr-ui'
import { createXrEmulator } from 'vue-xr-ui/emulator'
import { defineAsyncComponent } from 'vue'
import HelloPanel from './scenes/HelloPanel.vue'
import FrameStats from './components/FrameStats.vue'

// Bridge for the Playwright tests in e2e/, never shipped in production builds.
const TestHook = import.meta.env.DEV ? defineAsyncComponent(() => import('./e2e/TestHook')) : null
const params = new URLSearchParams(location.search)
// `?stats`: frame rate and draw calls in view, for measuring on the headset.
const stats = params.has('stats')
// `?scene=mr`: the mixed reality scene (passthrough, follow, planes, anchors, hand menu).
const mr = params.get('scene') === 'mr'
const MixedReality = defineAsyncComponent(() => import('./scenes/MixedReality.vue'))
// `?scene=patterns`: notifications, contextual panels, a window workspace, an arc of panels.
const patterns = params.get('scene') === 'patterns'
const Patterns = defineAsyncComponent(() => import('./scenes/Patterns.vue'))
// `?scene=objects`: 3D objects to move, turn and scale (XrTransformHandles).
const objects = params.get('scene') === 'objects'
const Objects = defineAsyncComponent(() => import('./scenes/Objects.vue'))
// `?scene=data`: XrTable and XrVirtualList with thousands of rows.
const data = params.get('scene') === 'data'
const DataScene = defineAsyncComponent(() => import('./scenes/DataScene.vue'))
// Tests open `/?e2e`: the emulator runs headless and is driven from code.
// `&room=<id>` loads a synthetic room for MR tests (planes, passthrough).
const room: EmulatedRoom | false = (params.get('room') as EmulatedRoom | null) ?? false
const emulator = createXrEmulator(params.has('e2e') ? { devUI: false, room } : mr ? { room: 'kitchen' } : {})
</script>

<template>
  <TresCanvas clear-color="#0d0f14" window-size>
    <TresPerspectiveCamera :position="[0, 1.5, 0.1]" :look-at="[0, 1.3, -1]" :fov="60" />
    <XrScene :emulator="emulator">
      <MixedReality v-if="mr" />
      <Patterns v-else-if="patterns" />
      <Objects v-else-if="objects" />
      <DataScene v-else-if="data" />
      <HelloPanel v-else />
      <component :is="TestHook" v-if="TestHook" />
      <FrameStats v-if="stats" />
    </XrScene>
  </TresCanvas>

  <div class="overlay">
    <template v-if="mr">
      <XrEnterButton mode="auto" />
      <a class="docs-link" href="?">Components</a>
    </template>
    <template v-else>
      <XrEnterButton mode="vr" />
      <XrEnterButton mode="ar" />
      <a class="docs-link" href="?scene=mr">Mixed reality</a>
      <a v-if="!patterns" class="docs-link" href="?scene=patterns">Patterns</a>
      <a v-if="!objects" class="docs-link" href="?scene=objects">Objects</a>
      <a v-if="!data" class="docs-link" href="?scene=data">Data</a>
      <a v-if="patterns || objects || data" class="docs-link" href="?">Components</a>
    </template>
    <a class="docs-link" href="https://vue-xr-ui-home.vercel.app" rel="noopener">Smart home</a>
    <a class="docs-link" href="https://vue-xr-ui.vercel.app" target="_blank" rel="noopener">Docs</a>
  </div>
</template>
