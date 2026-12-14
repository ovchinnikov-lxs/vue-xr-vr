import type { XrIconNode } from '../components/XrIcon'

// The few icons vue-xr-ui's own controls draw, copied from Lucide
// (https://lucide.dev, ISC licence) so the library needs no icon package.

export const CHECK_ICON: XrIconNode = [['path', { d: 'M20 6 9 17l-5-5' }]]
export const MINUS_ICON: XrIconNode = [['path', { d: 'M5 12h14' }]]
export const PLUS_ICON: XrIconNode = [
  ['path', { d: 'M5 12h14' }],
  ['path', { d: 'M12 5v14' }],
]
export const X_ICON: XrIconNode = [
  ['path', { d: 'M18 6 6 18' }],
  ['path', { d: 'm6 6 12 12' }],
]
export const INFO_ICON: XrIconNode = [
  ['circle', { cx: '12', cy: '12', r: '10' }],
  ['path', { d: 'M12 16v-4' }],
  ['path', { d: 'M12 8h.01' }],
]
export const SUCCESS_ICON: XrIconNode = [
  ['circle', { cx: '12', cy: '12', r: '10' }],
  ['path', { d: 'm9 12 2 2 4-4' }],
]
export const WARNING_ICON: XrIconNode = [
  ['path', { d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3' }],
  ['path', { d: 'M12 9v4' }],
  ['path', { d: 'M12 17h.01' }],
]
export const ERROR_ICON: XrIconNode = [
  ['circle', { cx: '12', cy: '12', r: '10' }],
  ['path', { d: 'm15 9-6 6' }],
  ['path', { d: 'm9 9 6 6' }],
]
export const PLAY_ICON: XrIconNode = [['path', { d: 'M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z' }]]
export const PAUSE_ICON: XrIconNode = [
  ['rect', { x: '14', y: '4', width: '4', height: '16', rx: '1' }],
  ['rect', { x: '6', y: '4', width: '4', height: '16', rx: '1' }],
]
export const REPLAY_ICON: XrIconNode = [
  ['path', { d: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }],
  ['path', { d: 'M3 3v5h5' }],
]
const SPEAKER = ['path', { d: 'M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z' }] as const
export const VOLUME_ICON: XrIconNode = [SPEAKER, ['path', { d: 'M16 9a5 5 0 0 1 0 6' }], ['path', { d: 'M19.4 18.4a9 9 0 0 0 0-12.8' }]]
export const MUTED_ICON: XrIconNode = [SPEAKER, ['path', { d: 'm22 9-6 6' }], ['path', { d: 'm16 9 6 6' }]]
