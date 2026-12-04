---
'vue-xr-ui': minor
---

API review for 1.0, so the same name means the same thing everywhere:

- `<XrTabs>` takes `options` like `<XrSelect>` and `<XrRadioGroup>`; `:tabs` still works with a warning and goes away in 1.0. `XrTabOption` is now the object form (`{ label, value, disabled? }`), and `change` also passes the chosen option. New `disabled` prop.
- `<XrTooltip>` and `<XrExitButton>` take `ui`. `<XrSlider>` emits `change` only when the drag ended on a new value.
- `ControlPointerEvent` is exported as a type; `<XrButton>`'s `click` passes one.
- The Core concepts guide lists the shared prop and event conventions.
