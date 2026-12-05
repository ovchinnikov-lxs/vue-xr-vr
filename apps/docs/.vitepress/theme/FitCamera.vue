<script setup lang="ts">
// Widens the demo camera just enough to show every UI root whole. Demos are
// framed for the desktop column; on a phone the canvas is narrower and would
// crop the sides. Never zooms in past the desktop framing (`minFov`).
import { useTresContext } from '@tresjs/core'
import { useXrFrame } from 'vue-xr-ui'
import { PerspectiveCamera, Vector3 } from 'three'

const props = defineProps<{ minFov: number }>()
const { scene, camera } = useTresContext()
const MARGIN = 1.08
const world = new Vector3()
const local = new Vector3()
let since = Infinity

useXrFrame((delta) => {
  since += delta
  if (since < 250) return
  since = 0
  const cam = camera.activeCamera.value
  if (!(cam instanceof PerspectiveCamera)) return
  let needed = 0
  scene.value.traverse((object) => {
    // A uikit layout root: a component with a size and no parent container.
    const node = object as unknown as { size?: { value?: [number, number] }; parentContainer?: { value?: unknown }; properties?: { value: { pixelSize?: number } } }
    if (!node.size?.value || node.parentContainer?.value != null) return
    const half = (node.size.value[0] * (node.properties?.value.pixelSize ?? 0.001)) / 2
    object.getWorldPosition(world)
    local.copy(world).applyMatrix4(cam.matrixWorldInverse)
    if (local.z >= 0) return
    // Horizontal tangent of the farther side of the root, from the camera.
    needed = Math.max(needed, ((Math.abs(local.x) + half) * MARGIN) / -local.z)
  })
  const minTan = Math.tan((props.minFov * Math.PI) / 360)
  const fov = (Math.atan(Math.max(minTan, needed / cam.aspect)) * 360) / Math.PI
  if (Math.abs(fov - cam.fov) > 0.1) {
    cam.fov = fov
    cam.updateProjectionMatrix()
  }
})
</script>

<template><slot /></template>
