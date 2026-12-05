# @vue-xr-ui/tokens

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
