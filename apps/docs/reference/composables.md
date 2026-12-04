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
component unmounts. `delta` is in seconds. `frame` is the WebXR frame in a
session (use it only inside the callback), `undefined` otherwise.

Use it instead of TresJS's `useLoop()`: that one runs on
`window.requestAnimationFrame`, which the browser pauses during an immersive
session.

```ts
const cube = shallowRef<Mesh>()
useXrFrame((delta) => {
  if (cube.value) cube.value.rotation.y += delta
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
