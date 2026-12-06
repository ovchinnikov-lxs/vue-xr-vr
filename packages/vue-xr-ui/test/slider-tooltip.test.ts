import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, type VNodeChild } from 'vue'
import { Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { darkTheme } from '@vue-xr-ui/tokens'
import { fire, mount } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrSlider } from '../src/components/XrSlider'
import { XrTooltip } from '../src/components/XrTooltip'
import { XrButton } from '../src/components/XrButton'
import { RENDER_LAYER } from '../src/runtime/context'

async function inPanel(content: () => VNodeChild, provides: Array<[unknown, unknown]> = []) {
  const t = mount(() => h(XrPanel, null, () => content()), provides)
  await t.settle()
  return t
}
const p = (node: UikitComponent) => node.properties.value as Record<string, unknown>

/** The world point at fraction `f` along a uikit node (its matrix maps a unit square onto it). */
function along(node: UikitComponent, f: number) {
  node.updateWorldMatrix(true, false)
  return new Vector3(f - 0.5, 0, 0).applyMatrix4(node.matrixWorld)
}

describe('XrSlider', () => {
  async function slider(extra: Record<string, unknown> = {}, initial = 20) {
    const model = ref(initial)
    const onChange = vi.fn()
    const t = await inPanel(() => [h(XrSlider, { name: 's', modelValue: model.value, 'onUpdate:modelValue': (v: number) => (model.value = v), onChange, ...extra })])
    const s = t.byName<UikitComponent>('s')
    const track = t.byName<UikitComponent>('track')
    const at = (f: number, type = 'pointerdown', id = 3) => fire(s, type, { pointerId: id, point: along(track, f) })
    return { t, s, track, model, onChange, at }
  }

  it('drags the value along the track, snapped to the step, and reports one change on release', async () => {
    const r = await slider({ step: 10 })
    r.at(0.5)
    expect(r.model.value).toBe(50)
    await nextTick()
    expect(p(r.t.byName('thumb')).transformTranslateZ).toBe(2)
    r.at(0.74, 'pointermove')
    expect(r.model.value).toBe(70)
    r.at(0.91, 'pointerup')
    expect(r.model.value).toBe(90)
    expect(r.onChange).toHaveBeenCalledTimes(1)
    expect(r.onChange).toHaveBeenCalledWith(90)
    await nextTick()
    expect(p(r.t.byName('fill')).width).toBe('90%')
    expect(p(r.t.byName('thumb')).transformTranslateZ).toBe(0)
  })

  it('draws the thumb over the fill, even when a part style overrides it', async () => {
    // Fill and thumb are sibling panels: uikit gives them the same draw order
    // unless told otherwise, and the fill then covered half the thumb.
    // uikit's draw order: zIndex, then depth, then element type, then patch.
    const order = (node: UikitComponent) => {
      const o = node.orderInfo.value!
      return [o.majorIndex, o.minorIndex, o.elementType, o.patchIndex]
    }
    const drawnAfter = (a: number[], b: number[]) => {
      const i = a.findIndex((v, k) => v !== b[k])
      return i >= 0 && a[i] > b[i]
    }
    for (const parts of [undefined, { thumb: { backgroundColor: 'red' } }]) {
      const r = await slider(parts ? { parts } : {}, 50)
      expect(drawnAfter(order(r.t.byName('thumb')), order(r.t.byName('fill')))).toBe(true)
    }
  })

  it('keeps decimal steps exact and clamps to min and max', async () => {
    const r = await slider({ min: 0, max: 1, step: 0.1 }, 0)
    r.at(0.3)
    expect(r.model.value).toBe(0.3)
    r.at(1, 'pointermove')
    expect(r.model.value).toBe(1)
    r.at(1, 'pointerup')
  })

  it('a press that ends where it started changes nothing', async () => {
    const r = await slider({}, 50)
    r.at(0.5)
    r.at(0.5, 'pointerup')
    // Dragged away and back: the value it ends on is where it began.
    r.at(0.5, 'pointerdown', 4)
    r.at(0.8, 'pointermove', 4)
    r.at(0.5, 'pointerup', 4)
    expect(r.model.value).toBe(50)
    expect(r.onChange).not.toHaveBeenCalled()
  })

  it('follows the pointer without v-model, and drops the drag when the pointer is lost', async () => {
    const t = await inPanel(() => [h(XrSlider, { name: 's', modelValue: 10 })])
    const s = t.byName<UikitComponent>('s')
    const track = t.byName<UikitComponent>('track')
    fire(s, 'pointerdown', { pointerId: 4, point: along(track, 0.8) })
    await nextTick()
    expect(p(t.byName('fill')).width).toBe('80%')
    fire(s, 'pointercancel', { pointerId: 4 })
    await nextTick()
    expect(p(t.byName('fill')).width).toBe('10%')
  })

  it('arrow keys step the value, clamped at the ends', async () => {
    const r = await slider({ step: 5, max: 25 })
    r.t.keyFocus.move(1)
    expect(r.t.keyFocus.key('ArrowRight')).toBe(true)
    expect(r.model.value).toBe(25)
    await nextTick()
    expect(r.t.keyFocus.key('ArrowUp')).toBe(true)
    expect(r.onChange).toHaveBeenCalledTimes(1)
    r.t.keyFocus.key('ArrowDown')
    await nextTick()
    r.t.keyFocus.key('ArrowLeft')
    expect(r.model.value).toBe(15)
  })

  it('disabled: no drag, no keys, greyed out; block stretches; a degenerate range shows empty', async () => {
    const r = await slider({ disabled: true, block: true })
    r.at(0.9)
    r.at(0.9, 'pointerup')
    expect(r.model.value).toBe(20)
    expect(r.t.keyFocus.move(1)).toBe(false)
    expect(p(r.s).alignSelf).toBe('stretch')
    expect(p(r.t.byName('fill')).backgroundColor).toBe(darkTheme.colors.disabled)
    const flat = await slider({ min: 5, max: 5, parts: { thumb: { width: 30, height: 30 }, track: { height: 12 } } }, 5)
    expect(p(flat.t.byName('fill')).width).toBe('0%')
    expect(p(flat.t.byName('thumb')).marginLeft).toBe(-15)
    expect(p(flat.t.byName('thumb')).positionTop).toBe(-9)
  })
})

describe('XrTooltip', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  async function tooltip(extra: Record<string, unknown> = {}, provides: Array<[unknown, unknown]> = []) {
    const disabled = ref(false)
    const text = ref('Delete')
    const t = await inPanel(() => [h(XrTooltip, { name: 'tip', text: text.value, disabled: disabled.value, ...extra }, () => [h(XrButton, { label: 'x' })])], provides)
    const tip = t.byName<UikitComponent>('tip')
    const bubble = t.byName<UikitComponent>('tooltip')
    return { t, tip, bubble, disabled, text, shown: () => p(bubble).display === 'flex' }
  }

  it('shows after the delay while hovered, hides when the last pointer leaves', async () => {
    const r = await tooltip({ delay: 300 })
    fire(r.tip, 'pointerenter', { pointerId: 1 })
    fire(r.tip, 'pointerenter', { pointerId: 2 })
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(r.shown()).toBe(false)
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(r.shown()).toBe(true)
    fire(r.tip, 'pointerleave', { pointerId: 1 })
    await nextTick()
    expect(r.shown()).toBe(true)
    fire(r.tip, 'pointerleave', { pointerId: 2 })
    await nextTick()
    expect(r.shown()).toBe(false)
  })

  it('a quick pass does not show it; events without a pointer id are ignored', async () => {
    const r = await tooltip()
    fire(r.tip, 'pointerenter', { pointerId: undefined })
    fire(r.tip, 'pointerenter', { pointerId: 1 })
    fire(r.tip, 'pointerleave', { pointerId: 1 })
    fire(r.tip, 'pointerleave', { pointerId: undefined })
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(r.shown()).toBe(false)
  })

  it('disabling hides it at once; disabled tooltips never show', async () => {
    const r = await tooltip({ delay: 0 })
    fire(r.tip, 'pointerenter', { pointerId: 1 })
    vi.advanceTimersByTime(0)
    await nextTick()
    expect(r.shown()).toBe(true)
    r.disabled.value = true
    await nextTick()
    await nextTick()
    expect(r.shown()).toBe(false)
    fire(r.tip, 'pointerenter', { pointerId: 5 })
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(r.shown()).toBe(false)
  })

  it('sits above or below, draws one layer over its surroundings, follows its text', async () => {
    const top = await tooltip()
    expect(p(top.bubble).positionBottom).toBe('100%')
    expect(p(top.bubble).renderOrder).toBe(1)
    top.text.value = 'Remove'
    await nextTick()
    expect(top.bubble.children[0]!.properties.value.text).toBe('Remove')
    const below = await tooltip({ placement: 'bottom' }, [[RENDER_LAYER, ref(4)]])
    expect(p(below.bubble).positionTop).toBe('100%')
    expect(p(below.bubble).renderOrder).toBe(5)
    below.t.unmount()
  })
})
