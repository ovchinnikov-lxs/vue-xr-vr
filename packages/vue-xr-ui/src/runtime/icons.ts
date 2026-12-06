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
