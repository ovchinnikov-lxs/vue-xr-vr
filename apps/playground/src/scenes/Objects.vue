<script setup lang="ts">
import { computed, ref } from 'vue'
import { XrButton, XrPanel, XrText, XrTransformHandles, type XrTransform, type XrTransformAction } from 'vue-xr-ui'

// 3D objects the user moves, turns and scales (#87).
const cratePosition = ref<[number, number, number]>([0, 1.15, -0.75])
const crateYaw = ref(0)
const crateScale = ref(1)
const lastAction = ref<XrTransformAction | 'none'>('none')
const ended = ref(0)
function onEnd(_t: XrTransform) {
  ended.value++
}
function reset() {
  cratePosition.value = [0, 1.15, -0.75]
  crateYaw.value = 0
  crateScale.value = 1
}
const crateState = computed(() => `Turned ${Math.round((crateYaw.value * 180) / Math.PI)}°, scale ${crateScale.value.toFixed(2)}`)
</script>

<template>
  <TresAmbientLight :intensity="1.2" />
  <TresDirectionalLight :position="[1, 3, 2]" :intensity="1.5" />
  <TresGridHelper :args="[10, 20, '#2a2f3a', '#1a1e26']" />

  <XrPanel name="objects-panel" :position="[-0.55, 1.35, -1]" :rotation="[0, 0.35, 0]" :width="320" :padding="4" :gap="2">
    <XrText variant="headline">Objects</XrText>
    <XrText muted>Grab an object to carry it. Drag a corner to scale it, a knob on a side to turn it, or hold it with both hands.</XrText>
    <XrText variant="label" name="crate-state">{{ crateState }}</XrText>
    <XrText variant="caption" name="crate-action">Last: {{ lastAction }}, ended {{ ended }}</XrText>
    <XrButton name="reset-objects" variant="secondary" size="sm" @click="reset">Reset</XrButton>
  </XrPanel>

  <XrTransformHandles
    v-model:position="cratePosition"
    v-model:yaw="crateYaw"
    v-model:scale="crateScale"
    name="crate"
    @start="lastAction = $event"
    @end="onEnd"
  >
    <TresMesh name="crate-mesh">
      <TresBoxGeometry :args="[0.16, 0.16, 0.16]" />
      <TresMeshStandardMaterial color="#c08a4a" :roughness="0.8" />
    </TresMesh>
  </XrTransformHandles>

  <!-- Handles always on, turning only: it stays the same size. -->
  <XrTransformHandles name="lamp" :position="[0.4, 1.1, -0.85]" handles="always" :scalable="false">
    <TresMesh name="lamp-base" :position="[0, -0.06, 0]">
      <TresCylinderGeometry :args="[0.05, 0.06, 0.02, 24]" />
      <TresMeshStandardMaterial color="#5b6577" />
    </TresMesh>
    <TresMesh name="lamp-shade" :position="[0, 0.04, 0]">
      <TresConeGeometry :args="[0.07, 0.1, 24, 1, true]" />
      <TresMeshStandardMaterial color="#f2c14e" :side="2" />
    </TresMesh>
  </XrTransformHandles>
</template>
