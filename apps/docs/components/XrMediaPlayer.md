# <code>&lt;XrMediaPlayer&gt;</code>

A video on a panel with its controls: play and pause, a seek bar that shows what is buffered, the time, mute and volume. Press the picture to play or pause; every control works with a controller ray, a pinch, a fingertip and the mouse.

<LiveDemo demo="media-player" />

## Usage

```vue
<script setup lang="ts">
const playing = ref(false)
const time = ref(0)
</script>

<template>
  <XrMediaPlayer v-model:playing="playing" v-model:current-time="time" src="/trailer.webm" :width="640" />
</template>
```

`src` takes a URL, a `MediaStream` (a camera or a screen share) or an `HTMLVideoElement` you already manage. The player takes the video's aspect ratio once its metadata loads.

### Sound and autoplay

Browsers, the Quest Browser included, refuse to start a video with sound before the user has interacted with the page. When that happens the player starts it muted and emits `update:muted` with `true`, so a bound `v-model:muted` shows it; the mute button turns the sound on.

### Controls that get out of the way

While the video plays, the control bar hides after `auto-hide` ms (3 s) without pointer activity. It comes back as soon as a ray, a fingertip or the mouse moves over the player. A press on the picture while the bar is hidden only brings the bar back, so a poke to find the controls does not pause the video. `:auto-hide="0"` keeps the bar shown; `:controls="false"` removes it.

### Keyboard

With key focus (Tab), Space or Enter plays and pauses, left and right seek 5 s, up and down change the volume.

### Videos from another origin

WebGL can only draw frames of a cross-origin video that the server allows: set `cross-origin="anonymous"` and serve it with `Access-Control-Allow-Origin`.

## API

<!--@include: ./api/XrMediaPlayer.md-->
