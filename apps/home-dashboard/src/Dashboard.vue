<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { House, Settings } from 'lucide'
import { XrBox, XrButton, XrExitButton, XrFollow, XrHandMenu, XrPanel, XrPlanes, XrSessionMenu, XrText, XrToggle, useXr } from 'vue-xr-ui'
import AreaWindow from './panels/AreaWindow.vue'
import ConnectWindow from './panels/ConnectWindow.vue'
import { home } from './home/context'
import { loadConnection } from './home/useHome'

const xr = useXr()
const showConnect = ref(false)
const showSurfaces = ref(false)
const menuOpen = ref(false)

// Start where the user left off: the demo home, or their Home Assistant.
onMounted(async () => {
  await home.connect(loadConnection())
  if (home.status.value !== 'connected') showConnect.value = true
})

/** Rooms side by side in an arc around the user, facing them, until they move them. */
const placements = computed(() => {
  const count = home.rooms.value.length
  return home.rooms.value.map((_, i) => {
    const angle = (i - (count - 1) / 2) * 0.62
    return {
      position: [Math.sin(angle) * 1.3, 1.35, -Math.cos(angle) * 1.3] as [number, number, number],
      rotation: [0, -angle, 0] as [number, number, number],
    }
  })
})

const statusLine = computed(() => {
  const s = home.status.value
  if (s === 'connected') return home.source.value === 'demo' ? 'Demo home' : 'Home Assistant'
  if (s === 'connecting') return 'Connecting…'
  if (s === 'error') return 'Not connected'
  return 'Offline'
})
</script>

<template>
  <AreaWindow v-for="(area, i) in home.rooms.value" :key="area.id" :area="area" v-bind="placements[i]!" />

  <ConnectWindow v-if="showConnect" @connected="showConnect = false" />

  <!-- A small bar that stays in view: status, settings and the way out. -->
  <XrFollow :distance="0.75" :height="-0.42">
    <XrPanel name="hud" :padding="3" :gap="2" direction="row" align="center">
      <XrButton name="settings" variant="ghost" size="sm" :icon="Settings" @click="showConnect = !showConnect" />
      <XrText variant="label" name="status">{{ statusLine }}</XrText>
      <XrExitButton name="exit" />
    </XrPanel>
  </XrFollow>

  <XrHandMenu hand="left" @open="menuOpen = true" @close="menuOpen = false">
    <XrPanel name="hand-menu" :width="260" :padding="3" :gap="2">
      <XrBox direction="row" align="center" :gap="2">
        <XrButton variant="ghost" size="sm" :icon="House" />
        <XrText variant="label">{{ statusLine }}</XrText>
      </XrBox>
      <XrToggle v-model="showSurfaces">Show surfaces</XrToggle>
      <XrButton variant="secondary" size="sm" block @click="showConnect = true">Connection…</XrButton>
      <XrExitButton block />
    </XrPanel>
  </XrHandMenu>
  <XrSessionMenu :gesture="!menuOpen" />

  <!-- While placing panels: where the walls and tables are. -->
  <XrPlanes v-if="showSurfaces && xr.mode.value === 'immersive-ar'" :labels="['wall', 'table']" />
</template>
