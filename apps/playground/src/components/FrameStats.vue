<script setup lang="ts">
// `?stats`: frame rate, frame time and draw calls, in view, in and out of
// a session. For measuring on the headset (#44): the session's refresh
// rate is what the browser granted, the frame time is measured between our
// frames (so a miss shows as a long one).
import { ref } from 'vue'
import { useTresContext } from '@tresjs/core'
import type { WebGLRenderer } from 'three'
import { XrFollow, XrPanel, XrText, useXr, useXrFrame } from 'vue-xr-ui'

const xr = useXr()
const { renderer } = useTresContext()
const line = ref('measuring…')

let frames = 0
let elapsed = 0
let worst = 0
let over = 0
useXrFrame((delta) => {
  frames++
  elapsed += delta
  worst = Math.max(worst, delta)
  const rate = xr.session.value?.frameRate
  // A frame that took more than one and a half refresh intervals: a missed frame.
  if (rate && delta > 1500 / rate) over++
  if (elapsed < 1000) return
  const calls = (renderer.instance as unknown as WebGLRenderer).info.render.calls
  line.value = [
    `${Math.round((frames * 1000) / elapsed)} fps${rate ? ` of ${rate} Hz` : ''}`,
    `${(elapsed / frames).toFixed(1)} ms avg, ${worst.toFixed(1)} worst`,
    `${over} missed, ${calls} draw calls`,
  ].join('\n')
  frames = 0
  elapsed = 0
  worst = 0
  over = 0
})
</script>

<template>
  <XrFollow :distance="0.7" :height="-0.25" :angle="20">
    <XrPanel name="frame-stats" variant="raised" :width="220" :padding="3">
      <XrText variant="caption">{{ line }}</XrText>
    </XrPanel>
  </XrFollow>
</template>
