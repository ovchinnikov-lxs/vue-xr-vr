# Patterns

Recipes for apps bigger than one panel. Each puts a few components together
the way the platform guidance suggests, with a live demo you can open in a
headset or in the emulator.

| Pattern | What it is | Built from |
| ------- | ---------- | ---------- |
| [Dashboard](./dashboard) | Several panels around you, a status bar that stays in view, a menu on your hand, feedback that waits for you. | `XrArc`, `XrFollow`, `XrHandMenu`, `useXrNotify` |
| [Multi-window workspace](./workspace) | A few windows that work as a set: one active, closable, recentred together, saved layouts. | `XrWindow`, `useXrWorkspace` |
| [Contextual panels](./contextual) | Controls that belong to a window or an object: toolbars on its edge, menus and details next to it. | `XrOrnament`, `XrPopover` |

The demo app ([live](https://vue-xr-ui-home.vercel.app), source in
`apps/home-dashboard`) uses all three.
