import { describe, expect, it } from 'vitest'
import { sample } from '../src/runtime/decor'
import { frame } from '../src/runtime/motion'
import { defineXrPanelEffect, panelEffect, resolveEffects } from '../src/runtime/effects'

describe('decor animation', () => {
  it('sine goes there and back over one period', () => {
    const a = [{ property: 'opacity', from: 0, to: 1, period: 2 }]
    expect(sample(a, 0).opacity).toBeCloseTo(0)
    expect(sample(a, 1).opacity).toBeCloseTo(1)
    expect(sample(a, 2).opacity).toBeCloseTo(0)
  })
  it('linear ramps and wraps; offset shifts the phase; unit makes a string', () => {
    const a = [{ property: 'positionTop', from: 0, to: 100, period: 4, ease: 'linear' as const, unit: '%' as const }]
    expect(sample(a, 1).positionTop).toBe('25%')
    expect(sample(a, 5).positionTop).toBe('25%')
    expect(sample([{ ...a[0]!, offset: 0.5 }], 0).positionTop).toBe('50%')
  })
  it('blink holds `to` for the first half of a period, `from` for the second', () => {
    const a = [{ property: 'opacity', from: 1, to: 0.2, period: 1, ease: 'blink' as const }]
    expect(sample(a, 0.25).opacity).toBeCloseTo(0.2)
    expect(sample(a, 0.75).opacity).toBeCloseTo(1)
  })
})

describe('enter motion', () => {
  it('every entrance ends at rest', () => {
    const atRest = { opacity: 1, transformTranslateY: 0, transformTranslateX: 0, transformScale: 1, transformScaleX: 1, transformScaleY: 1 }
    for (const enter of ['rise', 'unfold', 'glitch'] as const)
      for (const [key, value] of Object.entries(frame(enter, 1))) expect(value, `${enter} ${key}`).toBeCloseTo(atRest[key as keyof typeof atRest])
    expect(frame('none', 0.3)).toEqual({})
  })
  it('rise starts invisible and low (uikit translate Y points down)', () => {
    expect(frame('rise', 0)).toMatchObject({ opacity: 0, transformTranslateY: 40 })
  })
})

describe('panel effects', () => {
  defineXrPanelEffect('test-scan', 'outgoingLight *= 0.8;')
  it('maps a registered name to its material class and leaves others alone', () => {
    const Pulse = defineXrPanelEffect('test-pulse', 'outgoingLight *= 0.9;')
    expect(panelEffect('test-pulse')).toBe(Pulse)
    expect(resolveEffects({ panelMaterialClass: 'test-pulse' }).panelMaterialClass).toBe(Pulse)
    expect(resolveEffects({ panelMaterialClass: 'glass' }).panelMaterialClass).toBe('glass')
    expect(panelEffect('not-registered')).toBeUndefined()
  })
  it('keys its program by name and code', () => {
    const material = new (panelEffect('test-scan')!)()
    expect(material.customProgramCacheKey()).toMatch(/^vue-xr-ui-effect-test-scan-/)
  })
  it('only the double-sided variant (for root plates) draws from behind', () => {
    const front = new (panelEffect('test-scan')!)()
    front.side = 0
    expect(front.side).toBe(0)
    const both = new (panelEffect('test-scan', true)!)()
    both.side = 0
    expect(both.side).toBe(2)
    expect(both.customProgramCacheKey()).toBe(front.customProgramCacheKey())
  })
  it('a redefined effect gets a new program key', () => {
    const a = new (defineXrPanelEffect('test-redefine', 'outgoingLight *= 0.5;'))()
    const b = new (defineXrPanelEffect('test-redefine', 'outgoingLight *= 0.6;'))()
    expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey())
  })
})
