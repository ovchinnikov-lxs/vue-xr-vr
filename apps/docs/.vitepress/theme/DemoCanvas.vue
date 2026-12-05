<script setup lang="ts">
import { TresCanvas } from '@tresjs/core'
import { XrEnterButton, XrScene } from 'vue-xr-ui'
import FitCamera from './FitCamera.vue'
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ demo: string; height: number }>()
const demos = import.meta.glob('../../demos/*.vue')
const Demo = computed(() => {
  const load = demos[`../../demos/${props.demo}.vue`]
  if (!load) throw new Error(`[docs] No demo named ${props.demo} in apps/docs/demos/`)
  return defineAsyncComponent(load as () => Promise<{ default: object }>)
})

// Demos are framed for the desktop content column (about 690 px wide). On a
// narrower screen the canvas shrinks with the column (to 60 % of its height
// at least) and FitCamera widens the view so nothing is cropped.
const FOV = 28
const DESIGN_WIDTH = 690
const box = ref<HTMLElement>()
const width = ref(DESIGN_WIDTH)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => (width.value = entry!.contentRect.width || DESIGN_WIDTH))
  observer.observe(box.value!)
})
onBeforeUnmount(() => observer?.disconnect())
const scaledHeight = computed(() => Math.round(props.height * Math.min(1, Math.max(0.6, width.value / DESIGN_WIDTH))))
</script>

<template>
  <div ref="box" class="live-demo" :style="{ height: `${scaledHeight}px` }">
    <TresCanvas clear-color="#0d0f14">
      <TresPerspectiveCamera :position="[0, 1.45, 0]" :look-at="[0, 1.45, -1]" :fov="FOV" />
      <XrScene>
        <TresAmbientLight :intensity="0.8" />
        <component :is="Demo" />
        <FitCamera :min-fov="FOV" />
      </XrScene>
    </TresCanvas>
    <div class="live-demo__enter">
      <XrEnterButton mode="vr" />
    </div>
  </div>
</template>
