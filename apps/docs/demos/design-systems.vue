<script setup lang="ts">
// The same components, untouched, under four themes. The three example
// designs are only theme objects, built with vue-xr-ui's own tools:
// colours, type, panel shaders, ornaments, motion and per-component styles.
import { computed, ref } from 'vue'
import {
  XrBox,
  XrButton,
  XrCheckbox,
  XrListItem,
  XrNumberInput,
  XrPanel,
  XrProgress,
  XrRadioGroup,
  XrSelect,
  XrSlider,
  XrTabs,
  XrText,
  XrTextField,
  XrThemeProvider,
  XrToggle,
  XrTooltip,
  darkTheme,
} from 'vue-xr-ui'
// The example designs live in the playground; see its src/designs.
import { auroraTheme, holoTheme, risoTheme } from '../../playground/src/designs'

const designs = { Default: darkTheme, Aurora: auroraTheme, Holo: holoTheme, Riso: risoTheme }
type Design = keyof typeof designs
const design = ref<Design>('Holo')
const theme = computed(() => designs[design.value])

const power = ref(true)
const alerts = ref(false)
const quality = ref('High')
const volume = ref(60)
const view = ref('Grid')
const room = ref('kitchen')
const rooms = [
  { label: 'Kitchen', value: 'kitchen' },
  { label: 'Bedroom', value: 'bedroom' },
  { label: 'Office', value: 'office' },
]
const name = ref('')
const guests = ref(2)
const selected = ref('Aurora Lane')
</script>

<template>
  <XrThemeProvider :theme="theme">
    <XrPanel :position="[0, 1.45, -1.75]" :width="760" :gap="4">
      <XrTabs v-model="design" name="design" :options="Object.keys(designs)" block />

      <XrBox direction="row" :gap="6">
        <XrBox :gap="4" :ui="{ flexGrow: 1, flexBasis: 0 }">
          <XrText variant="title">Living room</XrText>
          <XrBox direction="row" :gap="3" wrap>
            <XrButton>Primary</XrButton>
            <XrButton variant="secondary">Secondary</XrButton>
            <XrTooltip text="Same component, four looks">
              <XrButton variant="ghost">Ghost</XrButton>
            </XrTooltip>
          </XrBox>
          <XrToggle v-model="power">Lights</XrToggle>
          <XrCheckbox v-model="alerts">Motion alerts</XrCheckbox>
          <XrRadioGroup v-model="quality" :options="['Low', 'High']" direction="row" />
          <XrText variant="label">Volume {{ volume }}</XrText>
          <XrSlider v-model="volume" block />
          <XrProgress :value="volume" label="Battery" show-value />
        </XrBox>

        <XrBox :gap="4" :ui="{ flexGrow: 1, flexBasis: 0 }">
          <XrTabs v-model="view" :options="['Grid', 'List', 'Map']" />
          <XrSelect v-model="room" :options="rooms" block />
          <XrTextField v-model="name" placeholder="Scene name" />
          <XrNumberInput v-model="guests" :min="1" :max="12" suffix="guests" />
          <XrBox :gap="1">
            <XrListItem
              v-for="artist in ['Aurora Lane', 'Night Ferry']"
              :key="artist"
              :label="artist"
              description="12 tracks"
              :selected="selected === artist"
              @click="selected = artist"
            />
          </XrBox>
        </XrBox>
      </XrBox>
    </XrPanel>
  </XrThemeProvider>
</template>
