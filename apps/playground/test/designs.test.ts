import { describe, expect, it } from 'vitest'
import { contrastRatio } from 'vue-xr-ui'
import { designs } from '../src/designs'

// The example designs must stay readable: the same contrast rules as the
// library's own themes (packages/tokens/test).
describe('example designs', () => {
  const flatten = (color: string, under: string) => {
    const m = color.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/)
    if (!m) return color
    const a = Number(m[4])
    const bg = [1, 3, 5].map((i) => parseInt(under.slice(i, i + 2), 16))
    return '#' + [1, 2, 3].map((i, k) => Math.round(Number(m[i]) * a + bg[k]! * (1 - a)).toString(16).padStart(2, '0')).join('')
  }
  for (const t of Object.values(designs)) {
    const c = t.colors
    const surface = flatten(c.surface, t.name === 'riso' ? '#ffffff' : '#000000')
    const on = (color: string) => flatten(color, surface)
    const pairs: [string, string, string][] = [
      ['text', 'surface', surface],
      ['text', 'surfaceRaised', on(c.surfaceRaised)],
      ['text', 'surfaceSunken', on(c.surfaceSunken)],
      ['textMuted', 'surface', surface],
      ['textMuted', 'surfaceRaised', on(c.surfaceRaised)],
      ['textMuted', 'surfaceSunken', on(c.surfaceSunken)],
      ['onPrimary', 'primary', c.primary],
      ['onPrimary', 'primaryHover', c.primaryHover],
      ['onPrimary', 'primaryActive', c.primaryActive],
      ['onSecondary', 'secondary', on(c.secondary)],
      ['danger', 'surface', surface],
    ]
    it.each(pairs)(`${t.name}: %s on %s is at least 4.5:1`, (fg, _bg, bg) => {
      expect(contrastRatio(flatten(c[fg as keyof typeof c], bg), bg)).toBeGreaterThanOrEqual(4.5)
    })
    it(`${t.name}: the focus ring stands out from the surface (3:1)`, () => {
      expect(contrastRatio(c.focusRing, surface)).toBeGreaterThanOrEqual(3)
    })
  }
})
