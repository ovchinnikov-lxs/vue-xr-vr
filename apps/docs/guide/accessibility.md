# Accessibility

XR adds its own barriers on top of the web's: arms get tired, hands shake,
text is fewer pixels, and motion the user did not cause can make them
feel sick. This page lists what vue-xr-ui does by default, what you can
switch, and what it cannot do yet.

## Built in

| Need | What the kit does |
| --- | --- |
| Large enough targets | Every control is at least `theme.interaction.minTarget` (44 dmm, about 4.4 cm at 1 m), so a shaky fingertip or ray still hits it. |
| Readable text | Body text is 18 dmm, the smallest (caption) 14 dmm. Panels scale with their `distance`, so text reads the same size wherever they are. See [Testing on a Quest](./quest#why-text-looks-softer-than-on-a-monitor). |
| Contrast | Both themes meet WCAG AA: 4.5:1 for every text colour on every surface it is used on (including white on the accent), 3:1 for the focus ring. A unit test checks each pair. `withAccent()` picks white or near-black text, whichever reads better on your colour. |
| Any input | Mouse, controller ray, hand ray with pinch, fingertip poke, and the [keyboard](./input#keyboard). One event for all of them. |
| Slow presses | A press counts on release however long it is held, and a drag never selects. See [Input](./input#press-rules). |
| Keyboard focus | Tab order, Enter / Space, arrows, and a visible focus ring. Dialogs keep focus inside. |
| Screen readers | The scene's controls are mirrored into a hidden DOM tree with their role, name and state. See [below](#screen-readers). |
| One hand, seated | `<XrHandMenu hand="right">` for left-handed use; `<XrFollow>` brings content back in front of a seated user who cannot turn round. |
| A way out | `<XrExitButton>` and `<XrSessionMenu>` (palm pinch asks to leave), as the system gesture is unreliable with hands. |

## Reduced motion

With the operating system's or browser's "reduce motion" setting on,
`<XrFollow>` jumps back in front of the viewer instead of gliding, and
buttons do not grow on hover. Apps can set it themselves, for example from
a comfort setting:

```ts
createApp(App).use(createXrUi({ reducedMotion: true }))

// or later, from a toggle in your settings panel
const reducedMotion = useXrReducedMotion()
reducedMotion.value = true
```

Use `useXrReducedMotion()` in your own animations too. The indeterminate
progress bar and spinner keep moving: they tell the user that something is
happening.

## Screen readers

A screen reader cannot read the pixels of a WebGL canvas. So `<XrScene>`
keeps a visually hidden copy of its controls in the page, right after the
canvas: one element per control Tab can reach, with its ARIA role
(`button`, `checkbox`, `switch`, `slider`, `radio`, `tab`, `combobox`,
`textbox`), its name and its state (`aria-checked`, `aria-selected`,
`aria-expanded`, `aria-valuenow`, `aria-disabled`), in Tab order. It
follows the scene a few times a second: a closed dialog's controls leave,
a new tab's controls arrive, a toggle's state changes.

- **Browsing.** VoiceOver, NVDA or JAWS walk those elements like any other
  part of the page, and pressing one (VoiceOver's VO+Space, Enter in NVDA)
  presses the real control. Focusing one moves the scene's key focus and
  ring there, so a sighted helper sees where the reader is, and arrow
  keys step sliders, radios, tabs and selects.
- **Tabbing in the canvas.** While the canvas has focus and the user Tabs
  through the scene, a live region (`role="status"`) reads out each control
  focus reaches, such as "Volume, slider, 40", and its new state when it
  changes.

A control is named by its own text (a button's label, a checkbox's text).
A control without text (an icon-only button, a slider, a select) needs an
`aria-label` attribute. The components pass no attributes to the DOM, so
this is read only for screen readers:

```vue
<XrButton :icon="Trash2" aria-label="Clear history" />
<XrSlider v-model="volume" aria-label="Volume" />
<XrSelect v-model="room" :options="rooms" aria-label="Room" />
```

Name the group the controls are in with `<XrScene label="Smart home">`
(default "3D scene"), and turn the mirror off with
`:screen-reader="false"` if your page already offers the same tasks in
regular HTML.

Controls of your own made with the [headless
composables](./custom-look) are mirrored too. `useXrCheckbox`,
`useXrSlider` and `useXrSelect` give their role and state; pass `label`
when the target has no text. `useXrFocusable` takes `accessible` for the
role and state:

```ts
useXrFocusable(box, {
  label: 'Night mode',
  activate: () => (night.value = !night.value),
  accessible: () => ({ role: 'switch', checked: night.value }),
})
```

What it does not do: inside an immersive session the headset's browser has
no screen reader for WebXR content, so the mirror helps on a desktop or
phone page, and to people who help a headset user from a screen. Text that
is not a control (a paragraph, a title) is not mirrored: put what a page
says into its labels, or into regular HTML beside the canvas.

## Labels for icon-only buttons

An icon alone is a guess. Give icon-only buttons a tooltip with the same
words a label would have, the same words as its `aria-label` for screen
readers, and a `name` so tests can find them:

```vue
<XrTooltip text="Clear history">
  <XrButton name="clear" variant="ghost" :icon="Trash2" aria-label="Clear history" />
</XrTooltip>
```
