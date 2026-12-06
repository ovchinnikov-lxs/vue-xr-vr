# <code>&lt;XrKeyboard&gt;</code>

An on-screen keyboard with built-in and custom layouts, digits, a symbols page, shift and caps lock, and a microphone key for voice input. It types into the last focused `<XrTextField>`, or edits its own `v-model`. On Meta Quest, where the headset's own keyboard opens for a focused field, it hides itself (`preferSystemKeyboard`). See [Text and voice input](/guide/text-input).

<LiveDemo demo="text-input" :height="480" />

## Usage

```vue
<XrKeyboard v-model:layout="language" :layouts="['en', 'ru', 'de']" enter-label="Send" />
```

A hide key at the end of the bottom row (as on the headset's keyboard) emits `close`. A keyboard without `v-model` also hides itself and lets go of the field, and shows again as soon as a text field is focused. With `v-model` the key is off unless you set `closable`; then hide the keyboard yourself on `close`.

Inside a panel or window the keyboard takes its full size where there is room and never spills out of a narrower one: every key shrinks, keeping its shape. Give the panel about `columns × minTarget` of width (672 dmm for English + Russian with digits) to keep keys at the minimum comfortable target: shrunk keys are smaller than `theme.interaction.minTarget`, and their labels keep full size, so shrink only a little.

## API

<!--@include: ./api/XrKeyboard.md-->
