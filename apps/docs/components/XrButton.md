# <code>&lt;XrButton&gt;</code>

A button with `primary`, `secondary` and `ghost` variants in three sizes. One `click` for the mouse, a controller ray, a hand pinch and a fingertip poke.

<LiveDemo demo="counter" />

## Usage

```vue
<XrButton @click="count++">Increment</XrButton>
<XrButton variant="secondary" :disabled="count === 0" @click="count = 0">Reset</XrButton>
<XrButton variant="ghost" size="sm">More</XrButton>
```

## Icons

`icon` takes a Lucide icon node or an SVG string (see [XrIcon](./XrIcon)) and draws it before the label, or after it with `icon-end`. A button with an icon and no label is round:

```vue
<script setup lang="ts">
import { Share2, Trash2 } from 'lucide'
</script>

<template>
  <XrButton :icon="Share2" label="Share" />
  <XrButton :icon="Trash2" variant="ghost" name="delete" />
</template>
```

## Angular size

A button is sized in its panel's units: it looks right at the panel's reading distance and shrinks as the viewer steps back. `angular-size` fixes its size in view instead, in degrees of its height as seen from the viewer's head. As they come closer or walk away the button resizes (icon, label and padding with it) and the layout reflows, so a toolbar on a far wall stays readable and easy to hit:

<LiveDemo demo="angular-size" />

```vue
<XrPanel :position="[0, 1.8, -3]">
  <XrBox direction="row" :gap="2">
    <XrButton variant="ghost" :icon="SkipBack" :angular-size="4" />
    <XrButton variant="ghost" :icon="Play" :angular-size="4" />
    <XrButton variant="ghost" :icon="SkipForward" :angular-size="4" />
  </XrBox>
</XrPanel>
```

- It never goes below the theme's `interaction.minTarget` (48 dmm is about 2.75°), the smallest comfortable target.
- Changes under 3% are ignored, so a swaying head does not relayout the panel every frame.
- XrPanel's and XrWindow's `distance` scale a whole panel once, for a known reading distance; `angular-size` follows the real distance, per button. A panel that grows its buttons grows too: leave room, or give the panel a fixed width.

## API

<!--@include: ./api/XrButton.md-->
