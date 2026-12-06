---
"vue-xr-ui": minor
"@vue-xr-ui/tokens": minor
---

XrKeyboard has a hide key at the end of the bottom row, like the headset's keyboard: it emits `close`, and a keyboard without `v-model` hides itself until a text field is focused again (`closable` turns it on or off). Inside a panel narrower than a full keyboard the keys now shrink to fit, keeping their shape, instead of spilling out of the panel and squeezing unevenly.
