<script setup lang="ts">
import { computed } from 'vue'
import { XrText, XrWindow } from 'vue-xr-ui'
import ClimateCard from './ClimateCard.vue'
import LightRow from './LightRow.vue'
import MediaCard from './MediaCard.vue'
import { domainOf } from '../home/types'
import type { AreaView } from '../home/useHome'

const props = defineProps<{ area: AreaView; position: [number, number, number]; rotation: [number, number, number] }>()

const lights = computed(() => props.area.entities.filter((e) => domainOf(e.entity_id) === 'light'))
const others = computed(() => props.area.entities.filter((e) => domainOf(e.entity_id) !== 'light'))
const lightsOn = computed(() => lights.value.filter((l) => l.state === 'on').length)
</script>

<template>
  <!-- Anchored per area: put the kitchen panel in the kitchen and it stays there, next visit too. -->
  <XrWindow :name="`area-${area.id || 'home'}`" :anchor="`area-${area.id || 'home'}`" :position="position" :rotation="rotation" :width="520" :padding="5" :gap="4" snap>
    <XrText variant="headline">{{ area.name }}</XrText>
    <XrText v-if="lights.length" variant="caption" muted>{{ lightsOn }} of {{ lights.length }} lights on</XrText>
    <LightRow v-for="light in lights" :key="light.entity_id" :entity="light" />
    <template v-for="entity in others" :key="entity.entity_id">
      <ClimateCard v-if="domainOf(entity.entity_id) === 'climate'" :entity="entity" />
      <MediaCard v-else :entity="entity" />
    </template>
  </XrWindow>
</template>
