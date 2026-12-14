<script setup lang="ts">
// No imports: the module auto-imports TresCanvas, every Xr* component and
// the useXr* composables, and renders the scene on the client only.
const count = ref(0)
</script>

<template>
  <TresCanvas window-size>
    <TresPerspectiveCamera :position="[0, 1.5, 0.1]" :look-at="[0, 1.4, -1]" />
    <XrScene>
      <XrPanel :position="[0, 1.45, -1]" :width="440">
        <XrText variant="headline">Hello, XR</XrText>
        <XrButton @click="count++">Clicked {{ count }} times</XrButton>
      </XrPanel>
      <SmokeProbe />
    </XrScene>
  </TresCanvas>
  <XrEnterButton mode="vr" />
  <p id="ssr">server-rendered</p>
</template>
