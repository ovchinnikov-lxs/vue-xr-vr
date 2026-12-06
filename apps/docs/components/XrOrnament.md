# <code>&lt;XrOrnament&gt;</code>

Controls on an edge of a window, floating a little in front of it: a
player's transport bar, a toolbar, tabs down a side. Like
[visionOS ornaments](https://developer.apple.com/design/human-interface-guidelines/ornaments)
and Android XR's orbiters.

<LiveDemo demo="contextual" />

## Usage

Place it anywhere inside an [`<XrWindow>`](./XrWindow) or a root
[`<XrPanel>`](./XrPanel):

```vue
<XrWindow :width="520">
  <XrText>Now playing</XrText>
  <XrOrnament edge="bottom">
    <XrButton :icon="SkipBack" variant="ghost" />
    <XrButton :icon="Play" />
    <XrButton :icon="SkipForward" variant="ghost" />
  </XrOrnament>
</XrWindow>
```

- `edge`: `top`, `bottom` (default), `left`, `right`, or `leading` /
  `trailing` (left / right in a left-to-right layout). `align` puts it at the
  `start`, `center` or `end` of that edge.
- `offset` is the gap to the edge in dmm (a negative one overlaps it);
  `depth` how far it floats in front of the window.
- It is a layout root of its own, drawn as a raised capsule: it does not
  scroll with the window's content and is never clipped by it. It moves
  with the window while it is carried, and hides with it.
- On the bottom edge of a window it takes the handle's place: the handle
  moves down under it, so both stay reachable.

Keep ornaments for the controls that act on the whole window; Apple's
guidance is to use them sparingly and keep them short.

## API

<!--@include: ./api/XrOrnament.md-->
