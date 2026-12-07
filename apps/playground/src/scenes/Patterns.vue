<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { Mesh } from 'three'
import { Ellipsis, Pause, Play, SkipBack, SkipForward } from 'lucide'
import { XrArc, XrBox, XrButton, XrHandMenu, XrListItem, XrNotificationCenter, XrOrnament, XrPanel, XrPopover, XrSessionMenu, XrText, XrToaster, XrToggle, XrWindow, useXrNotify, useXrWorkspace } from 'vue-xr-ui'

// Notifications (#76): a save that can fail, with Retry in the toast and in the history.
const { notify, unread } = useXrNotify()
const failNext = ref(true)
const saves = ref(0)
function save() {
  if (failNext.value) {
    failNext.value = false
    notify({ id: 'save-error', type: 'error', title: 'Save failed', text: 'The server did not answer.', action: { label: 'Retry', onPress: save } })
    return
  }
  saves.value++
  notify({ id: `saved-${saves.value}`, type: 'success', title: 'Saved', text: `Version ${saves.value}` })
}
function failSave() {
  failNext.value = true
  save()
}
const followToasts = ref(true)
const menuOpen = ref(false)

// Contextual panels (#77): an ornament under a window, a menu at a button, a popover at a 3D object.
// The cube opens it on pointerup: pointer-events' `click` needs the release within 300 ms, a slow poke is not one.
const playing = ref(false)
const track = ref(1)
const menu = ref(false)
const lastAction = ref('No action yet')
function act(action: string, close: () => void) {
  lastAction.value = action
  close()
}
const cube = shallowRef<Mesh>()
const cubeOpen = ref(false)
const cubeColor = ref('#4f7cff')
function paint(color: string, close: () => void) {
  cubeColor.value = color
  close()
}
const openCube = () => (cubeOpen.value = true)
watch(cube, (mesh, old) => {
  old?.removeEventListener('pointerup' as never, openCube)
  mesh?.addEventListener('pointerup' as never, openCube)
})
onBeforeUnmount(() => cube.value?.removeEventListener('pointerup' as never, openCube))

// Workspace (#78): closable windows, the active one in full, recenter and saved layouts.
// "mail" has no position: opened next to the others, it finds a free place.
const workspace = useXrWorkspace()
const notesOpen = ref(true)
const mailOpen = ref(false)
const layoutNote = ref('No layout saved')
function saveLayout() {
  workspace.layout('playground')
  layoutNote.value = 'Layout saved'
}
// XrArc (#79): behind the viewer (turn around), panels and a window side by side on an arc.
const arcPanels = ref(['A', 'B', 'C'])
const addArcPanel = () => arcPanels.value.push(String.fromCharCode(65 + arcPanels.value.length))
const toolbarPresses = ref(0)
function restoreLayout() {
  layoutNote.value = workspace.restore('playground') ? 'Layout restored' : 'No layout saved'
}
</script>

<template>
  <TresAmbientLight :intensity="0.6" />
  <TresGridHelper :args="[10, 20, '#2a2d36', '#1b1d24']" />

  <XrPanel name="notify-demo" :position="[-0.62, 1.4, -1.05]" :rotation="[0, 0.45, 0]" :width="360" :gap="3">
    <XrText variant="title">Notifications</XrText>
    <XrText variant="caption" muted>The first save fails: its toast keeps Retry until you press it.</XrText>
    <XrBox direction="row" :gap="2">
      <XrButton name="save" size="sm" @click="save">Save</XrButton>
      <XrButton name="fail" variant="secondary" size="sm" @click="failSave">Fail</XrButton>
      <XrButton name="info" variant="ghost" size="sm" @click="notify({ id: 'hello', title: 'Hello', text: 'Closes once seen' })">Info</XrButton>
    </XrBox>
    <XrToggle v-model="followToasts" name="follow-toasts">Toasts follow me</XrToggle>
    <XrText variant="caption" name="saves">Saved {{ saves }} times, {{ unread }} unread</XrText>
  </XrPanel>

  <XrNotificationCenter name="center" :position="[-0.62, 0.95, -1.05]" :rotation="[0, 0.45, 0]" :width="360" :max-height="200" />

  <XrWindow name="player" closable :position="[0.62, 1.45, -1.05]" :rotation="[0, -0.45, 0]" :width="360" :gap="3">
    <XrBox direction="row" align="center" justify="space-between">
      <XrText variant="title">Track {{ track }}</XrText>
      <XrPopover v-model:open="menu" name="more" placement="right">
        <XrButton name="more-button" variant="ghost" size="sm" :icon="Ellipsis" />
        <template #content="{ close }">
          <XrListItem name="rename" label="Rename" @click="act('Renamed', close)" />
          <XrListItem name="duplicate" label="Duplicate" @click="act('Duplicated', close)" />
          <XrListItem name="delete" label="Delete" @click="act('Deleted', close)" />
        </template>
      </XrPopover>
    </XrBox>
    <XrText variant="caption" name="player-state" muted>{{ playing ? 'Playing' : 'Paused' }} • {{ lastAction }}</XrText>
    <XrOrnament name="controls" edge="bottom">
      <XrButton name="previous" variant="ghost" size="sm" :icon="SkipBack" @click="track = Math.max(1, track - 1)" />
      <XrButton name="play" size="sm" :icon="playing ? Pause : Play" @click="playing = !playing" />
      <XrButton name="next" variant="ghost" size="sm" :icon="SkipForward" @click="track++" />
    </XrOrnament>
  </XrWindow>

  <TresMesh ref="cube" name="cube" :position="[0.62, 1.05, -1.0]">
    <TresBoxGeometry :args="[0.12, 0.12, 0.12]" />
    <TresMeshBasicMaterial :color="cubeColor" />
  </TresMesh>
  <XrPopover v-model:open="cubeOpen" name="cube-info" :target="cube" placement="right" :width="220">
    <template #content="{ close }">
      <XrText variant="label">A cube</XrText>
      <XrBox direction="row" :gap="2">
        <XrButton name="cube-blue" size="sm" variant="secondary" label="Blue" @click="paint('#4f7cff', close)" />
        <XrButton name="cube-pink" size="sm" variant="secondary" label="Pink" @click="paint('#f43f5e', close)" />
      </XrBox>
    </template>
  </XrPopover>

  <XrPanel name="workspace-demo" :position="[0, 0.92, -1.1]" :width="420" :gap="2" :padding="4">
    <XrText variant="label">Workspace • Active: {{ workspace.active.value ?? 'none' }} • {{ layoutNote }}</XrText>
    <XrBox direction="row" :gap="2" wrap>
      <XrButton name="recenter" size="sm" @click="workspace.recenter()">Recenter</XrButton>
      <XrButton name="save-layout" size="sm" variant="secondary" @click="saveLayout">Save layout</XrButton>
      <XrButton name="restore-layout" size="sm" variant="secondary" @click="restoreLayout">Restore</XrButton>
      <XrButton name="open-notes" size="sm" variant="ghost" @click="notesOpen = true">Notes</XrButton>
      <XrButton name="open-mail" size="sm" variant="ghost" @click="mailOpen = true">Mail</XrButton>
      <XrButton name="arc-add" size="sm" variant="ghost" @click="addArcPanel">Arc +1</XrButton>
    </XrBox>
  </XrPanel>

  <!-- Angular size (#83): a toolbar on the far wall. Step back: the lower row keeps its size in view, the upper one shrinks. -->
  <XrPanel name="far-toolbar" :position="[0, 2.1, -2.4]" :gap="2" :padding="4">
    <XrText variant="caption" muted>Fixed size • angular-size 4° • {{ toolbarPresses }} presses</XrText>
    <XrBox direction="row" :gap="2" align="center">
      <XrButton name="tb-fixed" variant="ghost" :icon="SkipBack" @click="toolbarPresses++" />
      <XrButton variant="ghost" :icon="Play" @click="toolbarPresses++" />
      <XrButton variant="ghost" :icon="SkipForward" @click="toolbarPresses++" />
    </XrBox>
    <XrBox direction="row" :gap="2" align="center">
      <XrButton name="tb-angular" variant="ghost" :icon="SkipBack" :angular-size="4" @click="toolbarPresses++" />
      <XrButton variant="ghost" :icon="Play" :angular-size="4" @click="toolbarPresses++" />
      <XrButton variant="ghost" :icon="SkipForward" :angular-size="4" @click="toolbarPresses++" />
    </XrBox>
  </XrPanel>

  <XrWindow v-model:open="notesOpen" name="notes" closable :position="[0, 1.5, -1.3]" :width="300" :gap="2">
    <XrText variant="title">Notes</XrText>
    <XrText variant="caption" muted>Press a window to make it active; the others dim.</XrText>
  </XrWindow>
  <XrWindow v-model:open="mailOpen" name="mail" closable :width="300" :gap="2">
    <XrText variant="title">Mail</XrText>
    <XrText variant="caption" muted>Opened where it covers nothing.</XrText>
  </XrWindow>

  <XrArc name="arc" :rotation="[0, Math.PI, 0]" :radius="1.2" :height="1.4">
    <XrPanel v-for="p in arcPanels" :key="p" :name="`arc-${p.toLowerCase()}`" :width="220" :padding="4">
      <XrText variant="title">Arc {{ p }}</XrText>
    </XrPanel>
    <XrWindow name="arc-window" closable :width="220" :padding="4">
      <XrText variant="title">Arc window</XrText>
    </XrWindow>
  </XrArc>

  <XrToaster name="toaster" :follow="followToasts" :duration="2500" />

  <XrHandMenu hand="left" @open="menuOpen = true" @close="menuOpen = false">
    <XrNotificationCenter name="hand-center" :width="300" :max-height="180" :padding="3" />
  </XrHandMenu>
  <XrSessionMenu :gesture="!menuOpen" />
</template>
