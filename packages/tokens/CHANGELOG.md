# @vue-xr-ui/tokens

## 1.2.0

## 1.1.0

### Minor Changes

- 9cea0e2: Add `XrArc`: lays panels and windows side by side on an arc around the viewer, facing them (`radius`, `height`, `spacing`, `facing`). It re-arranges when children change; a window moved by hand leaves the arc. The docs get a Patterns section: dashboard, multi-window workspace and contextual panels.
- 0c2ab3f: Contextual panels: `<XrOrnament>` attaches controls to an edge of a window or root panel, floating in front of it and moving with it (a bottom ornament moves the window's handle down under it). `<XrPopover>` opens a floating panel at the control it wraps or at any 3D object (`target`), closes on a press outside and Escape, and works as a context menu. XrIcon inside a scrolling list no longer disappears when its panel is moved or turned.
- e739d3b: Themes can now build a whole design language, not only colours: `theme.components` gives each component a `ui` and `parts` (or a function of its props returning them), merged under what an instance passes; a style can use an animated panel shader registered with `defineXrPanelEffect` (`panelMaterialClass: '<name>'`) and add animated ornaments (`decor`); `theme.motion.enter` sets how root panels, windows and dialogs appear (`rise`, `unfold`, `glitch`). Reduced motion holds shaders and ornaments still. New guide: Your own design language, with three example looks.
- 1718a28: XrKeyboard has a hide key at the end of the bottom row, like the headset's keyboard: it emits `close`, and a keyboard without `v-model` hides itself until a text field is focused again (`closable` turns it on or off). Inside a panel narrower than a full keyboard the keys now shrink to fit, keeping their shape, instead of spilling out of the panel and squeezing unevenly.
- 0c71ded: Notifications with history: `useXrNotify()` posts toasts (`info`, `success`, `warning`, `error`, with an optional action) and keeps a history with read / unread. `<XrToaster>` shows them in view, following the viewer lazily; a toast's timer runs only while it is in view, and errors, warnings and toasts with an action stay until dismissed or acted on. `<XrNotificationCenter>` lists the history with the unread count and each action. Themes get optional `success` and `warning` colours.
- 9cea0e2: Add `useXrWorkspace()`: the windows of a scene work as a set. The last used window is active and the other closable ones dim (theme part `XrWindow.inactive`); `recenter()` brings every open window back in front of the viewer; `layout()` / `restore()` save and load where they are. `XrWindow` gets `closable` and `v-model:open`, and a window without `position` opens where it does not cover the others.

### Patch Changes

- 5ad2d24: Fix a crash when a component's children reorder at runtime, for example toggling `iconEnd` on an `XrButton` with an icon.
- 8f2f685: Fix `XrSlider`'s thumb drawing under the value fill: the fill could cover half of the thumb.

## 1.0.1

### Patch Changes

- Published from GitHub Actions with npm trusted publishing (OIDC) and provenance; no long-lived npm token is involved any more.

## 1.0.0

### Major Changes

- 3a0600a: 1.0: the API is stable and follows semver from here on.

  **Breaking:** `<XrTabs :tabs>`, deprecated in 0.4, is gone: use `:options`.

  What 1.0 covers: every component works with the mouse, a controller ray, a hand pinch and a fingertip poke, with keyboard focus; mixed reality (passthrough, planes, anchors that persist); themes, `parts` and headless composables for your own look; an emulated Quest 3 for development and tests; docs with a live demo and an API table for every component.

## 0.4.0

### Patch Changes

- 7291863: Accessibility:
  - Reduced motion: `useXrReducedMotion()` (and `createXrUi({ reducedMotion })`) follows `prefers-reduced-motion`. When on, `<XrFollow>` jumps instead of gliding and buttons do not grow on hover.
  - Contrast: both themes meet WCAG AA for every text colour on its surfaces. The dark theme's accent is a little deeper (`#3d6cf2`) so white labels reach 4.5:1, its hover no longer lightens, the light theme's hover and danger are darker. `withAccent()` picks the label colour that reads better, and derives hover and pressed shades that never read worse than the accent.
  - A new Accessibility guide.

## 0.3.0

## 0.2.0

### Minor Changes

- 30350af: New theme colour `colors.scrim`, the backdrop behind XrDialog. Custom themes written as a full `ThemeTokens` object (not through `defineTheme` / `withAccent`) must add it.

Released together with vue-xr-ui 0.2.0 (the two packages share one version).

## 0.1.0

### Minor Changes

- First public release: XrScene, XrPanel, XrWindow, XrBox, XrText, XrButton,
  XrToggle, XrSlider, XrTabs, XrList, XrTooltip, XrTextField, XrKeyboard (with
  voice input), XrThemeProvider, XrEnterButton; useXr, useXrFrame, useXrTheme;
  dark and light themes with `withAccent`. Works with mouse, controller rays,
  hand pinch and fingertip poke on Quest 3 and PC VR.
