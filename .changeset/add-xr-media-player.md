---
'vue-xr-ui': minor
'@vue-xr-ui/tokens': minor
---

Add XrMediaPlayer: a video on a panel with play and pause, a seek bar with the buffered range, the time, mute and volume. `src` takes a URL, a `MediaStream` or a `<video>` element; `v-model:playing`, `v-model:current-time`, `v-model:volume` and `v-model:muted`. A press on the picture plays or pauses, the bar hides while playing and comes back on pointer activity, keyboard focus seeks with the arrows, and a video the browser will not play with sound starts muted. Themes can style its parts (`theme.components.XrMediaPlayer`).
