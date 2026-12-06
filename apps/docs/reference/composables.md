# Composables

All are exported from `vue-xr-ui`. `useXr` and `useXrTheme` work anywhere
in the app once [`createXrUi`](./plugin#createxrui-options) is installed;
the others need to be called in a component inside `<XrScene>`.

## `useXr()`

```ts
function useXr(): XrController
```

The XR session: its state and how to enter and leave it. Works in DOM
components and inside the canvas.

```ts
const xr = useXr()
const label = computed(() => (xr.isPresenting.value ? 'Exit' : 'Enter VR'))
```

| Member           | Type                                   | Description |
| ---------------- | -------------------------------------- | ----------- |
| `isPresenting`   | `Readonly<Ref<boolean>>`               | An immersive session is running. |
| `mode`           | `Ref<XrMode \| null>`                  | `'immersive-vr'`, `'immersive-ar'` or `null` outside a session. |
| `supported`      | `Ref<{ vr: boolean; ar: boolean }>`    | What the browser (or the emulator) can start. |
| `systemKeyboard` | `Readonly<Ref<boolean>>`               | The session has a system keyboard (Quest browser). `<XrKeyboard>` hides itself then. |
| `session`        | `ShallowRef<XRSession \| undefined>`   | The WebXR session, for anything the library does not wrap. |
| `store`          | `ShallowRef<XRStore \| undefined>`     | The @pmndrs/xr store `<XrScene>` created. |
| `enterVR()`      | `() => Promise<void>`                  | Starts a VR session. Call it from a user gesture (a click). |
| `enterAR()`      | `() => Promise<void>`                  | Starts a mixed-reality (passthrough) session. |
| `exit()`         | `() => Promise<void>`                  | Ends the session. |

## `useXrFrame(callback)`

```ts
function useXrFrame(cb: (delta: number, frame: XRFrame | undefined) => void): void
```

Runs `cb` every frame, in the browser and in the headset; removed when the
component unmounts. `delta` is in milliseconds. `frame` is the WebXR frame in a
session (use it only inside the callback), `undefined` otherwise.

Use it instead of TresJS's `useLoop()`: that one runs on
`window.requestAnimationFrame`, which the browser pauses during an immersive
session.

```ts
const cube = shallowRef<Mesh>()
useXrFrame((delta) => {
  if (cube.value) cube.value.rotation.y += delta / 1000
})
```

## `useXrTheme()`

```ts
function useXrTheme(): Ref<ThemeTokens>
```

The active theme. Read it to style your own parts the way the components
are styled; assign `.value` to switch the theme at runtime. Inside an
`<XrThemeProvider>` it returns that provider's theme.

```ts
const theme = useXrTheme()
theme.value = withAccent(lightTheme, '#22c55e')
```

See [Theming](../guide/theming) and [Tokens](./tokens).

## `useXrReducedMotion()`

```ts
function useXrReducedMotion(): Ref<boolean>
```

Whether to keep motion to a minimum. When true, `<XrFollow>` jumps back in
front of the viewer instead of gliding, and buttons do not grow on hover.
It follows the user's `prefers-reduced-motion` setting unless
`createXrUi({ reducedMotion })` sets it; assign `.value` for an in-app
comfort setting. Read it in your own animations too.

```ts
const reducedMotion = useXrReducedMotion()
useXrFrame((delta) => {
  if (!reducedMotion.value) orb.rotation.y += delta / 1000
})
```

See [Accessibility](../guide/accessibility).

## `useXrPlanes()`

```ts
function useXrPlanes(): Readonly<ShallowRef<readonly XrPlane[]>>
```

The real surfaces the headset knows from its room setup: walls, floor,
tables… The list changes when planes appear or go; each plane's `matrix`,
`center` and `normal` update in place every frame, so read them in
`useXrFrame`. Empty outside a session and on devices without plane
detection.

```ts
const planes = useXrPlanes()
const tables = computed(() => planes.value.filter((p) => p.label === 'table'))
```

| `XrPlane` field | Type                           | Description |
| --------------- | ------------------------------ | ----------- |
| `label`         | `string`                       | `wall`, `floor`, `ceiling`, `table`, `couch`, … in lower case; empty when the device does not say. |
| `orientation`   | `'horizontal' \| 'vertical'`   | |
| `matrix`        | `Matrix4`                      | Plane space to world. The plane lies in its local x/z; local +y is its normal. |
| `polygon`       | `readonly Vector2[]`           | The outline in local x/z, metres. |
| `min`, `max`    | `Vector2`                      | Bounds of the outline in local x/z. |
| `center`        | `Vector3`                      | World centre of the bounds. |
| `normal`        | `Vector3`                      | World normal. |
| `tracked`       | `boolean`                      | Tracked this frame. |
| `plane`         | `XRPlane`                      | The WebXR plane. |

`XrSnapTarget` (the `snap` prop of `<XrWindow>`) is `true` (walls and
tables), `false`, or a list of labels.

## `useXrAnchor(id)`

```ts
function useXrAnchor(id: MaybeRefOrGetter<string>): XrAnchorHandle
```

A place in the room kept under `id`, across sessions and page reloads: a
persistent WebXR anchor where the headset has them (Quest), the pose in the
floor space elsewhere. `<XrAnchor>` and `<XrWindow anchor>` are built on it.

```ts
const lamp = useXrAnchor('lamp')
await lamp.place(position, quaternion) // world space
useXrFrame(() => {
  if (lamp.anchored.value) mesh.matrix.copy(lamp.matrix)
})
```

| Member                       | Type                       | Description |
| ---------------------------- | -------------------------- | ----------- |
| `matrix`                     | `Matrix4`                  | World pose, valid while `anchored` is true. Updated every frame. |
| `anchored`                   | `Readonly<Ref<boolean>>`   | There is a pose for it now. |
| `saved`                      | `Readonly<Ref<boolean>>`   | Something is saved under this id. |
| `place(position, quaternion)`| `Promise<void>`            | Anchors here (world space), replacing the saved place. |
| `forget()`                   | `Promise<void>`            | Drops the saved place and the headset's anchor. |

See [Mixed reality](../guide/mixed-reality#anchors-staying-put-in-the-room).

## `useXrNotify()`

```ts
function useXrNotify(): XrNotifier
```

The scene's notifications: post a toast and keep a history. Each
`<XrScene>` has its own queue; call it in a component inside the scene.
[`<XrToaster>`](../components/XrToaster) shows the toasts and
[`<XrNotificationCenter>`](../components/XrNotificationCenter) the history.

```ts
const { notify, unread } = useXrNotify()
notify({ type: 'success', title: 'Saved' })
notify({ id: 'save', type: 'error', title: 'Save failed', text: 'Offline', action: { label: 'Retry', onPress: save } })
```

`notify(options)` takes:

| Option       | Type                                          | Description |
| ------------ | --------------------------------------------- | ----------- |
| `title`      | `string`                                      | One short line. |
| `text`       | `string`                                      | More detail, under the title. |
| `type`       | `'info' \| 'success' \| 'warning' \| 'error'` | Colour and icon. `info` by default. |
| `action`     | `{ label, onPress }`                          | A button on the toast and in the centre. |
| `persistent` | `boolean`                                     | Stay until dismissed. Errors, warnings and toasts with an action always do. |
| `duration`   | `number`                                      | Milliseconds in view before it closes, instead of the toaster's. |
| `id`         | `string`                                      | Replaces the notification with this id ("Saving…" → "Saved"). |

| Member          | Type                                    | Description |
| --------------- | --------------------------------------- | ----------- |
| `notify(o)`     | `string`                                | Posts one; returns its id. |
| `history`       | `ComputedRef<XrNotification[]>`         | Everything kept, newest first: `read`, `toast` (still shown), `time`. |
| `toasts`        | `ComputedRef<XrNotification[]>`         | The ones still shown as toasts. |
| `unread`        | `ComputedRef<number>`                   | How many are not read. |
| `max`           | `Ref<number>`                           | How many the history keeps (50). |
| `dismiss(id)`   | `void`                                  | Closes its toast, marks it read. |
| `act(id)`       | `void`                                  | Runs its action, closes its toast, marks it read. |
| `markRead(id?)` | `void`                                  | Marks one, or all, read. |
| `remove(id)`    | `void`                                  | Drops one from the history. |
| `clear()`       | `void`                                  | Empties the history. |

## `useXrWorkspace()`

```ts
function useXrWorkspace(): XrWorkspace
```

The windows of the scene, together. Every [`<XrWindow>`](../components/XrWindow#workspace)
in the `<XrScene>` joins it; layouts save windows under their `name`. Call
it in a component inside the scene.

```ts
const workspace = useXrWorkspace()
workspace.recenter()            // every open window in an arc in front of the viewer
workspace.layout('desk')        // save where the named windows are, and which are open
workspace.restore('desk')       // put them back (false if nothing was saved)
workspace.setOpen('mail', true) // open one by name; its v-model:open follows
```

| Member              | Type                                   | Description |
| ------------------- | -------------------------------------- | ----------- |
| `windows`           | `ComputedRef<{ name, open, active }[]>`| Every window, in the order they appeared. |
| `active`            | `ComputedRef<string \| undefined>`     | The window used last (pressed, carried, opened). |
| `activate(name)`    | `void`                                 | Makes a window the active one. |
| `setOpen(name, o)`  | `void`                                 | Opens or closes a window. |
| `recenter(options?)`| `void`                                 | Every open window back in an arc in front of the viewer, left to right as they were. Options: `distance` (1.1 m), `height` (-0.1 m from the eyes), `gap` (0.05 m). |
| `layout(name)`      | `void`                                 | Saves every named window's place and open state (localStorage). |
| `restore(name)`     | `boolean`                              | Puts them back. False if nothing is saved. |
| `forget(name)`      | `void`                                 | Drops a saved layout. |

## Headless controls

The behaviour of the built-in controls without their look. See
[Build your own look](/guide/custom-look) for a walk-through. Options take
a value, a ref or a getter. `target` is a template ref to an `<XrBox>`:
it receives Tab, Enter/Space, arrows and the focus ring. Spread the
returned handlers into the `ui` of the box that takes the press.

### `useXrCheckbox(options)`

| Option | Type | Description |
| --- | --- | --- |
| `target` | `XrTarget` | The box that takes focus. |
| `modelValue` | `boolean` | Checked or not. |
| `indeterminate` | `boolean` | "Some selected": a press then checks it. |
| `disabled` | `boolean` | Presses and Tab skip it. |
| `onUpdate` | `(value, event) => void` | The new state after a press or Enter/Space. |
| `radius`, `ring` | `number`, `boolean` | Focus ring corner radius (dmm); `false` draws none. |

Returns `checked`, `indeterminate`, `handlers`, `focused`, `toggle()`.

### `useXrSlider(options)`

| Option | Type | Description |
| --- | --- | --- |
| `target` | `XrTarget` | The box that takes presses and focus. |
| `track` | `XrTarget` | The box values map across, left (`min`) to right (`max`). Defaults to `target`. |
| `modelValue`, `min`, `max`, `step` | `number` | As on `<XrSlider>` (0, 100, 1). |
| `disabled` | `boolean` | |
| `onUpdate` | `(value) => void` | While dragging and on an arrow key. |
| `onChange` | `(value) => void` | When a drag ends on a new value, and on an arrow key. |

Returns `value` (follows the pointer while dragging), `fraction` (0 to 1),
`dragging`, `handlers`, `focused`, `stepBy(1 | -1)`.

### `useXrSelect(options)`

| Option | Type | Description |
| --- | --- | --- |
| `target` | `XrTarget` | The trigger. |
| `inside` | `XrTarget[]` | Boxes a press on which does not close it (your list). |
| `modelValue` | `V` | The chosen value. |
| `options` | `{ label, value, disabled? }[]` | The choices. |
| `disabled` | `boolean` | Closes it and keeps it closed. |
| `onUpdate` | `(value, option) => void` | A choice (a press on an option, or Up/Down on the trigger). |

Returns `open`, `selected`, `triggerHandlers`, `optionHandlers(option)`,
`choose(option)`, `setOpen(open)`, `focused`. It closes on a choice, a
press on the trigger, a press outside, and Escape.

### `useXrPress(options)`

Pointer handlers for anything pressable: `onDown`, `onMove`, `onPress`
(down then up from the same pointer, however long), `onRelease`,
`onCancel`, `disabled`, and `cancelAfter` (metres along the surface after
which a drag cancels the press).

### `useXrFocusable(target, options)`

Tab order, the focus ring and keys for any box: `activate` (Enter, Space),
`arrow(key)` (return whether it used the key), `disabled`, `radius`,
`ring`. Returns `focused`.
