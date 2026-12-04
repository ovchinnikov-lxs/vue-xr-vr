---
'vue-xr-ui': patch
---

On PC VR in desktop Chrome (and in the emulator) the scene no longer updates and renders twice per XR frame: `useXrFrame` callbacks run once per frame, with its `XRFrame`, and the GPU does half the work.
