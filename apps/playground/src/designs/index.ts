// Example design languages for the playground and the docs. Not part of the
// library: they show what its theme tools can build.
import { auroraTheme } from './aurora'
import { holoTheme } from './holo'
import { risoTheme } from './riso'

export { auroraTheme, holoTheme, risoTheme }
export const designs = { aurora: auroraTheme, holo: holoTheme, riso: risoTheme } as const
