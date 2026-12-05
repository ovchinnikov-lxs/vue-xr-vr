import { describe, expect, it } from 'vitest'
import { contrastRatio, darkTheme, defineTheme, lightTheme, pixelSizeAt, themePresets, withAccent } from '../src'

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for a colour on itself', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#4f7cff', '#4f7cff')).toBeCloseTo(1, 5)
  })

  it('is symmetric and accepts 3-digit hex', () => {
    expect(contrastRatio('#fff', '#123456')).toBeCloseTo(contrastRatio('#123456', '#ffffff'), 10)
  })

  it('rejects colours that are not hex', () => {
    expect(() => contrastRatio('red', '#fff')).toThrow(/hex color/)
  })
})

describe('withAccent', () => {
  it('sets the primary colour and derives hover, pressed and focus', () => {
    const t = withAccent(darkTheme, '#22c55e')
    expect(t.colors.primary).toBe('#22c55e')
    expect(t.colors.primaryHover).not.toBe(t.colors.primary)
    expect(t.colors.primaryActive).not.toBe(t.colors.primary)
    expect(t.colors.focusRing).not.toBe(t.colors.primary) // dark theme: a light tint
    expect(withAccent(lightTheme, '#22c55e').colors.focusRing).toBe('#22c55e')
  })

  it('picks readable text on the accent, and hover / pressed read no worse', () => {
    for (const accent of ['#4f7cff', '#22c55e', '#f59e0b', '#f43f5e', '#a855f7', '#ffff00', '#0a0a0a', '#3d6cf2']) {
      const c = withAccent(darkTheme, accent).colors
      const base = contrastRatio(c.primary, c.onPrimary)
      expect(base).toBeGreaterThanOrEqual(3.5)
      expect(contrastRatio(c.primaryHover, c.onPrimary)).toBeGreaterThanOrEqual(base)
      expect(contrastRatio(c.primaryActive, c.onPrimary)).toBeGreaterThanOrEqual(base)
    }
  })

  it('leaves the rest of the theme alone', () => {
    const t = withAccent(darkTheme, '#22c55e')
    expect(t.colors.surface).toBe(darkTheme.colors.surface)
    expect(t.typography).toBe(darkTheme.typography)
  })
})

describe('defineTheme', () => {
  it('merges each group one level deep', () => {
    const t = defineTheme(darkTheme, { name: 'brand', radius: { md: 16 }, colors: { surface: '#101826' } })
    expect(t.name).toBe('brand')
    expect(t.radius.md).toBe(16)
    expect(t.radius.sm).toBe(darkTheme.radius.sm)
    expect(t.colors.surface).toBe('#101826')
    expect(t.colors.text).toBe(darkTheme.colors.text)
    expect(t.space).toBe(darkTheme.space)
  })

  it('merges component styles by component name', () => {
    const base = defineTheme(darkTheme, { name: 'a', components: { XrPanel: { ui: { borderWidth: 2 } }, XrButton: { ui: { borderWidth: 1 } } } })
    const t = defineTheme(base, { name: 'b', components: { XrButton: () => ({ ui: { borderWidth: 3 } }) } })
    expect(t.components?.XrPanel).toEqual({ ui: { borderWidth: 2 } })
    expect(typeof t.components?.XrButton).toBe('function')
    expect(withAccent(t, '#22c55e').components).toBe(t.components)
  })
})

describe('themes', () => {
  // WCAG AA: 4.5:1 for text (label and body sizes are not "large" text),
  // 3:1 for UI parts such as the focus ring. Translucent surfaces are
  // measured over black (dark) or white (light), as in passthrough.
  const flatten = (color: string, under: string) => {
    const m = color.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/)
    if (!m) return color
    const a = Number(m[4])
    const bg = [1, 3, 5].map((i) => parseInt(under.slice(i, i + 2), 16))
    return '#' + [1, 2, 3].map((i, k) => Math.round(Number(m[i]) * a + bg[k]! * (1 - a)).toString(16).padStart(2, '0')).join('')
  }
  for (const t of [darkTheme, lightTheme, ...Object.values(themePresets)]) {
    const c = t.colors
    const light = ['light', 'brutal', 'clay'].includes(t.name)
    const surface = flatten(c.surface, light ? '#ffffff' : '#000000')
    // Cards, wells and secondary buttons sit on the panel.
    const on = (color: string) => flatten(color, surface)
    const text: [string, string, string][] = [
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
    it.each(text)(`${t.name}: %s on %s is at least 4.5:1`, (fg, _bg, bg) => {
      expect(contrastRatio(flatten(c[fg as keyof typeof c], bg), bg)).toBeGreaterThanOrEqual(4.5)
    })
    it(`${t.name}: focus ring and accent stand out from the surface (3:1)`, () => {
      expect(contrastRatio(c.focusRing, surface)).toBeGreaterThanOrEqual(3)
      // Brutal and Clay set their accent off with ink borders or a raised
      // edge (their component styles), not with colour alone.
      if (!['brutal', 'clay'].includes(t.name)) expect(contrastRatio(flatten(c.primary, surface), surface)).toBeGreaterThanOrEqual(3)
    })
  }

  it('pixelSizeAt is 1 dmm per metre of distance', () => {
    expect(pixelSizeAt(1)).toBe(0.001)
    expect(pixelSizeAt(2)).toBe(0.002)
  })
})
