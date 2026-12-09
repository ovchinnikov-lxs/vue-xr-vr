# vue-xr-ui

## 1.2.0

### Minor Changes

- f90a800: Add `<XrPopupLayer>`: floats your own content at an element, the way `<XrSelect>` floats its list. It is a layout root of its own, so a scrolling `<XrList>` or an `overflow: hidden` box around the anchor does not clip it; it draws over the UI around it and moves with a carried window. Pair it with `useXrSelect` for a select or menu with your own look.

### Patch Changes

- 2716d90: Fix a double click from a fast fingertip poke that pushes through a control. The touch pointer let go once the tip was 3 cm from where it went down, 1 cm behind the panel, then pressed again from behind or on the way out. A fingertip that let go behind a surface now presses nothing behind or within 1 cm of a surface until it presses from further out, as a new poke does.
  - @vue-xr-ui/tokens@1.2.0

## 1.1.0

### Minor Changes

- 9cea0e2: Add `XrArc`: lays panels and windows side by side on an arc around the viewer, facing them (`radius`, `height`, `spacing`, `facing`). It re-arranges when children change; a window moved by hand leaves the arc. The docs get a Patterns section: dashboard, multi-window workspace and contextual panels.
- ef0d1f7: `XrButton` takes `angular-size`: its height in degrees as seen from the viewer, kept as they come closer or step back (icon, label and padding resize, the layout reflows), never below the theme's `minTarget`. A toolbar on a far wall stays readable and easy to hit.
- 0c2ab3f: Contextual panels: `<XrOrnament>` attaches controls to an edge of a window or root panel, floating in front of it and moving with it (a bottom ornament moves the window's handle down under it). `<XrPopover>` opens a floating panel at the control it wraps or at any 3D object (`target`), closes on a press outside and Escape, and works as a context menu. XrIcon inside a scrolling list no longer disappears when its panel is moved or turned.
- e739d3b: Themes can now build a whole design language, not only colours: `theme.components` gives each component a `ui` and `parts` (or a function of its props returning them), merged under what an instance passes; a style can use an animated panel shader registered with `defineXrPanelEffect` (`panelMaterialClass: '<name>'`) and add animated ornaments (`decor`); `theme.motion.enter` sets how root panels, windows and dialogs appear (`rise`, `unfold`, `glitch`). Reduced motion holds shaders and ornaments still. New guide: Your own design language, with three example looks.
- 1718a28: XrKeyboard has a hide key at the end of the bottom row, like the headset's keyboard: it emits `close`, and a keyboard without `v-model` hides itself until a text field is focused again (`closable` turns it on or off). Inside a panel narrower than a full keyboard the keys now shrink to fit, keeping their shape, instead of spilling out of the panel and squeezing unevenly.
- 0c71ded: Notifications with history: `useXrNotify()` posts toasts (`info`, `success`, `warning`, `error`, with an optional action) and keeps a history with read / unread. `<XrToaster>` shows them in view, following the viewer lazily; a toast's timer runs only while it is in view, and errors, warnings and toasts with an action stay until dismissed or acted on. `<XrNotificationCenter>` lists the history with the unread count and each action. Themes get optional `success` and `warning` colours.
- 9cea0e2: Add `useXrWorkspace()`: the windows of a scene work as a set. The last used window is active and the other closable ones dim (theme part `XrWindow.inactive`); `recenter()` brings every open window back in front of the viewer; `layout()` / `restore()` save and load where they are. `XrWindow` gets `closable` and `v-model:open`, and a window without `position` opens where it does not cover the others.

### Patch Changes

- 5ad2d24: Fix a crash when a component's children reorder at runtime, for example toggling `iconEnd` on an `XrButton` with an icon.
- 8f2f685: Fix `XrSlider`'s thumb drawing under the value fill: the fill could cover half of the thumb.
- Updated dependencies [9cea0e2]
- Updated dependencies [5ad2d24]
- Updated dependencies [0c2ab3f]
- Updated dependencies [e739d3b]
- Updated dependencies [1718a28]
- Updated dependencies [0c71ded]
- Updated dependencies [8f2f685]
- Updated dependencies [9cea0e2]
  - @vue-xr-ui/tokens@1.1.0

## 1.0.1

### Patch Changes

- Published from GitHub Actions with npm trusted publishing (OIDC) and provenance; no long-lived npm token is involved any more.
- Updated dependencies
  - @vue-xr-ui/tokens@1.0.1

## 1.0.0

### Major Changes

- 3a0600a: 1.0: the API is stable and follows semver from here on.

  **Breaking:** `<XrTabs :tabs>`, deprecated in 0.4, is gone: use `:options`.

  What 1.0 covers: every component works with the mouse, a controller ray, a hand pinch and a fingertip poke, with keyboard focus; mixed reality (passthrough, planes, anchors that persist); themes, `parts` and headless composables for your own look; an emulated Quest 3 for development and tests; docs with a live demo and an API table for every component.

### Minor Changes

- a11fbc6: Restyling beyond the theme:

  - `parts` on every component with inner parts: raw uikit properties per named part, merged after the defaults (`<XrSlider :parts="{ track: { height: 4 }, thumb: { width: 14 } }">`). The names are listed on each component's page.
  - Headless composables keep the behaviour (mouse, ray, pinch, poke; capture; Tab, keys and the focus ring) and leave the look to you: `useXrCheckbox`, `useXrSlider`, `useXrSelect`, plus `useXrPress` and `useXrFocusable` for anything else. They take a template ref to an `<XrBox>`, which now exposes its uikit `node`.
  - A new guide: Build your own look.
  - `<XrSlider>` ends a drag when its pointer is lost (tracking lost) instead of keeping the dragged value.

### Patch Changes

- efa6c59: On PC VR in desktop Chrome (and in the emulator) the scene no longer updates and renders twice per XR frame: `useXrFrame` callbacks run once per frame, with its `XRFrame`, and the GPU does half the work.
- Updated dependencies [3a0600a]
  - @vue-xr-ui/tokens@1.0.0

## 0.4.0

### Minor Changes

- 69ecad9: API review for 1.0, so the same name means the same thing everywhere:

  - `<XrTabs>` takes `options` like `<XrSelect>` and `<XrRadioGroup>`; `:tabs` still works with a warning and goes away in 1.0. `XrTabOption` is now the object form (`{ label, value, disabled? }`), and `change` also passes the chosen option. New `disabled` prop.
  - `<XrTooltip>` and `<XrExitButton>` take `ui`. `<XrSlider>` emits `change` only when the drag ended on a new value.
  - `ControlPointerEvent` is exported as a type; `<XrButton>`'s `click` passes one.
  - The Core concepts guide lists the shared prop and event conventions.

- bc358c2: **Breaking:** the WebXR emulator is opt-in, from its own entry. `<XrScene>` no longer injects it by default, and `iwer`, `@iwer/devui` and `@iwer/sem` are optional peer dependencies instead of dependencies, so an app that does not use it no longer bundles our copy (devui 2 with React, the synthetic rooms). (@pmndrs/xr still depends on an older iwer of its own.)

  Migrate: `npm i -D iwer @iwer/devui @iwer/sem`, then

  ```ts
  import { createXrEmulator } from "vue-xr-ui/emulator";
  const emulator = import.meta.env.DEV
    ? createXrEmulator({ room: "kitchen" })
    : undefined;
  ```

  and `<XrScene :emulator="emulator">`. `:emulator="false"` can go; `true` or an options object now logs a warning and does nothing.

### Patch Changes

- 7291863: Accessibility:
  - Reduced motion: `useXrReducedMotion()` (and `createXrUi({ reducedMotion })`) follows `prefers-reduced-motion`. When on, `<XrFollow>` jumps instead of gliding and buttons do not grow on hover.
  - Contrast: both themes meet WCAG AA for every text colour on its surfaces. The dark theme's accent is a little deeper (`#3d6cf2`) so white labels reach 4.5:1, its hover no longer lightens, the light theme's hover and danger are darker. `withAccent()` picks the label colour that reads better, and derives hover and pressed shades that never read worse than the accent.
  - A new Accessibility guide.
- 42e7643: Children shown later with `v-if`, or added to a `v-for`, now take their place in template order instead of landing after their siblings. This also fixes the keyboard Tab order for them.
- c640f3d: Text focus and the modal dialog stack belong to one `<XrScene>`, not to the page: with two canvases on a page, an open `<XrDialog>` in one no longer stops text fields in the other from taking focus, and an `<XrKeyboard>` types only into fields of its own scene.
- 7457980: Keyboard focus scrolls the nearest scrolling container (an `<XrList>`, a scrolling `<XrBox>`) so the focused control is in view, and Tab no longer skips rows that are scrolled out of sight.
- 6ecba07: The Inter font atlases ship as WebP files (`dist/fonts/*.webp`) next to small JSON metrics, instead of base64 inside 250 KB JSON chunks: a third less to download per weight, and the image decodes off the main thread. Your bundler copies them like any `new URL(…, import.meta.url)` asset.
- 5685d61: Keyboard navigation: with the canvas focused, Tab and Shift+Tab move through the scene's controls in template order (skipping disabled and hidden ones, and staying inside an open dialog), Enter and Space press, and arrows step through tabs, radio options, select options and sliders. A focus ring in the theme's `focusRing` colour shows after keyboard use and hides on any pointer press. The canvas gets `tabindex="0"`.
- Updated dependencies [7291863]
  - @vue-xr-ui/tokens@0.4.0

## 0.3.0

### Minor Changes

- 2e54186: Anchors that persist: `<XrWindow anchor="name">` remembers where the user put it down, across sessions and reloads; `<XrAnchor id>` keeps any content at a spot in the room (`place()`, `forget()`, slot props and ref); `useXrAnchor(id)` for code. On a Quest they are persistent WebXR anchors; elsewhere the pose in the floor space is saved in localStorage.
- 57a7849: Add `<XrFollow>` (keeps content in view: lazy follow with `distance`, `height`, `angle`, `speed`, `active`, `face`; `follow` / `settle` events; jumps in front on session start and recentre) and `<XrBillboard>` (turns content to face the viewer, `axis="y"` or `"all"`).
- 46f2833: Add `<XrHandMenu>`: a menu above the palm of a tracked hand, shown when the palm faces the viewer (`hand`, `angle` with hysteresis, `offset`, `open` / `close` events).
- 83b4e2d: Passthrough polish: in an `immersive-ar` session `<XrScene>` clears to transparent and hides `scene.background` so the room shows through (`:passthrough="false"` to keep them), and restores both when the session ends. `<XrScene>` emits `recenter` when the user recentres the view. `<XrEnterButton mode="auto">` starts passthrough where the device has it, VR elsewhere. The emulator takes the furnished IWER rooms (`kitchen`, `bedroom`...) as `room`.
- 2e54186: Snap to walls and tables: `<XrWindow snap>` sticks to real surfaces from the room setup while carried (flat on a wall facing into the room, standing on a table facing you), with `snapDistance`, a `snap` event and a `place` event on release. `useXrPlanes()` returns the detected planes (label, orientation, world matrix, centre, normal, outline) and `<XrPlanes>` draws them.

### Patch Changes

- 0ba70e0: XrDialog's backdrop dims the whole scene (a shell around the head, drawn over everything but the dialog) instead of a flat plane you could walk through. Popups and tooltips inside a dialog draw over it. A fingertip no longer presses the backdrop; rays and pinches still close the dialog on it.
- 0ba70e0: New `XrExitButton` (an in-scene button that ends the session, shown only in one) and `XrSessionMenu` (a left palm pinch opens "Leave VR?" with Stay / Exit), so users can leave a session with hands alone. `useXr().exit()` now waits for the current frame, so it can be called from a button in the scene.
- 1167b1e: XrScene hides a hand or controller the headset has lost (out of the cameras' view) and turns off its pointers until tracking returns, instead of leaving a frozen hand hanging under the head.
- 0ba70e0: Windows, dialogs and root panels now show a plain back plate from behind instead of vanishing. Inner panels, text and icons stay front-only.
- 0ba70e0: XrTextField with the Quest system keyboard: a press focuses the field on its release (inside the session's `select` event), and closing the keyboard drops the field's focus so the next tap opens it again. Before, the keyboard opened under a held trigger, showed no caret and typed nothing.
- 0ba70e0: XrScene renders sessions at the device's native resolution with no fixed foveation by default (`frameBufferScaling: 'high'`, `foveation: 0`), for sharper text in the headset. Override both through `options`.
- 2e54186: Panels that face the viewer (windows, dialogs, follow, billboards) now face the point between the eyes instead of the left eye.
  - @vue-xr-ui/tokens@0.3.0

## 0.2.0

### Minor Changes

- 30350af: Add XrDialog: a modal panel that opens in front of the viewer, at reading distance and facing them, over a backdrop that dims and blocks the UI behind it. `v-model:open`, `title` / `actions` slots; closes on its × button, Escape or a press on the backdrop with any input, and emits `close` with the reason. New theme colour `colors.scrim` for the backdrop.

  Custom themes written as a full `ThemeTokens` object (not through `defineTheme` / `withAccent`) must add `colors.scrim`.

### Patch Changes

- 8d7cba7: Add XrCheckbox (`v-model`, `indeterminate`, label) and XrRadioGroup (`v-model`, options as strings or `{ label, value, description, disabled }`, `direction`, `gap`). Whole rows are targets, for mouse, ray, pinch and fingertip.
- ea0224b: Add XrIcon: Lucide icon nodes (`import { Heart } from 'lucide'`) or SVG strings, drawn in the surrounding text colour; outlines are triangulated, since uikit's Svg only fills. XrButton takes an `icon` (and `iconEnd`); without a label it is a round icon button.
- 1ed0eb1: Add XrNumberInput: − / + buttons (held, they repeat) around a field, with `v-model`, `min`, `max`, `step`, `precision` and `suffix`. Typed text is parsed, clamped and rounded on Enter or blur; text that is not a number puts the last value back.
- 4ca03d3: Add XrProgress: a bar that fills to `value / max` with an optional label and percentage, an `indeterminate` bar that sweeps, and `variant="spinner"`. It animates on the XR frame loop, so it keeps moving in a session.
- 4c00f34: Add XrSelect: a dropdown with `v-model`, options as strings or `{ label, value, description, disabled }`, a `placeholder`, and `placement` (below or above the field). The list floats over the content around it (drawn on top, closer to the viewer, and first for the pointer), scrolls past `maxHeight`, and closes on a choice, a press on the field, Escape, or a press anywhere outside it, with mouse, controller ray, pinch or fingertip.
- d694463: XrDialog keeps text focus inside: while it is open, fields outside it cannot take focus (Tab and `focus()` included) and XrKeyboard stops typing into them; on close, focus goes back. A dialog opened over another opens in front of it, and Escape closes only the topmost.
- 6954a4f: Every prop and event has a JSDoc description, so editors show it on hover and every docs API table is complete.
- 952c35d: The npm page now has the full README (badges, screenshots, install guide,
  components) and links to the docs site, issues and author.
- a486591: The npm README lists every component, including XrIcon, XrCheckbox, XrRadioGroup, XrProgress, XrSelect and XrNumberInput.
- 7f7a562: Fixes after review: closing a dialog blurs its own fields, and focus goes back correctly when stacked dialogs close out of order; XrSelect closes when its field scrolls out of view or is hidden, and Escape inside a dialog closes the list only; XrIcon shares one geometry per icon and is SSR-safe; the indeterminate XrProgress moves without re-rendering; checkbox and radio targets are never narrower than `minTarget`; a held XrNumberInput button stops when the pointer slides off.
- c5fcb30: XrSelect's list is now a layout root of its own that follows the field, so a scrolling or clipping container around the select (an XrList) no longer cuts it off. It is named `<name>-popup`, and options `option-<value>`.
- 8ea5132: Meta Quest system keyboard: `<XrKeyboard>` (without `v-model`) hides itself in a session that has a system keyboard (`XRSession.isSystemKeyboardSupported`), so Quest Browser no longer shows two keyboards at once. New prop `preferSystemKeyboard` (default `true`) and `useXr().systemKeyboard`. `<XrTextField>`'s caret now follows text typed by the system keyboard instead of staying where it was.
- 38c14a3: XrTooltip: the bubble is drawn over neighbouring text (renderOrder and a small step towards the viewer instead of zIndexOffset, which let later text show through).
- Updated dependencies [8d7cba7]
- Updated dependencies [30350af]
- Updated dependencies [ea0224b]
- Updated dependencies [1ed0eb1]
- Updated dependencies [4ca03d3]
- Updated dependencies [4c00f34]
- Updated dependencies [d694463]
- Updated dependencies [6954a4f]
- Updated dependencies [952c35d]
- Updated dependencies [7f7a562]
- Updated dependencies [c5fcb30]
- Updated dependencies [8ea5132]
- Updated dependencies [38c14a3]
  - @vue-xr-ui/tokens@0.2.0

## 0.1.0

### Minor Changes

- First public release: XrScene, XrPanel, XrWindow, XrBox, XrText, XrButton,
  XrToggle, XrSlider, XrTabs, XrList, XrTooltip, XrTextField, XrKeyboard (with
  voice input), XrThemeProvider, XrEnterButton; useXr, useXrFrame, useXrTheme;
  dark and light themes with `withAccent`. Works with mouse, controller rays,
  hand pinch and fingertip poke on Quest 3 and PC VR.

### Patch Changes

- Updated dependencies
  - @vue-xr-ui/tokens@0.1.0
