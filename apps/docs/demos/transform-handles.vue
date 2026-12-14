<script setup lang="ts">
import { ref } from 'vue'
import { XrTransformHandles } from 'vue-xr-ui'

// Grab the crate to carry it, drag a corner to scale it, a side knob to turn it.
const position = ref<[number, number, number]>([0, 1.3, -0.8])
const yaw = ref(0.4)
const scale = ref(1)
</script>

<template>
  <TresAmbientLight :intensity="1.2" />
  <TresDirectionalLight :position="[1, 3, 2]" :intensity="1.5" />
  <XrTransformHandles v-model:position="position" v-model:yaw="yaw" v-model:scale="scale" handles="always">
    <TresMesh>
      <TresBoxGeometry :args="[0.2, 0.2, 0.2]" />
      <TresMeshStandardMaterial color="#c08a4a" :roughness="0.8" />
    </TresMesh>
  </XrTransformHandles>
</template>
