# Home dashboard

A mixed-reality smart-home dashboard for Meta Quest 3, built only on the
public API of [vue-xr-ui](../../packages/vue-xr-ui). It is the library's demo
app: every panel is a component from the docs.

- A window per room (from Home Assistant's areas): lights with a switch and a
  dimmer, a thermostat with a target and a mode, a speaker with transport
  controls, volume and progress.
- Put a room's window in that room: windows snap to walls and tables and stay
  where you put them, next visit too (persistent anchors on a Quest).
- A status bar that follows your gaze, a menu on the left palm, and a palm
  pinch to leave.
- **Demo home** (default): three rooms that live in the page, so it works
  without a server. **Home Assistant**: your own, over its WebSocket API.

## Run it

```bash
pnpm install
pnpm --filter home-dashboard dev        # http://localhost:5174, emulated Quest 3
pnpm --filter home-dashboard dev:https  # https://<your-ip>:5174 for a Quest on the same Wi-Fi
```

The deployed site injects the emulator with `?emulator`, for visitors without
a headset.

## Connect Home Assistant

1. In Home Assistant: your profile → Security → Long-lived access tokens →
   Create token.
2. In the dashboard: the gear on the status bar → Home Assistant → address
   and token → Connect. They are saved in this browser's local storage.

A page on `https` (the deployed site, or `dev:https`) can only open `wss://`:
reach Home Assistant through Home Assistant Cloud or a reverse proxy with
TLS. On plain `http://localhost` a LAN address such as
`http://homeassistant.local:8123` works.

## Code

- `src/home/`: the data layer. `homeAssistant.ts` (WebSocket: auth, states,
  area registry, `state_changed`, services), `demoHome.ts` (the same
  contract in memory), `useHome.ts` (reactive states grouped by area).
- `src/panels/`: one component per kind of thing: `AreaWindow`, `LightRow`,
  `ClimateCard`, `MediaCard`, `ConnectWindow`.
- `src/Dashboard.vue`: the scene.
