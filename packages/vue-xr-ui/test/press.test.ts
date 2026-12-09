import { describe, expect, it, vi } from 'vitest'
import { Matrix4, Object3D, Vector3 } from 'three'
import { fractionAlong, usePress, type ControlPointerEvent } from '../src/runtime/press'

const at = (pointerId: number, x = 0, extra: Partial<ControlPointerEvent> = {}): ControlPointerEvent => ({
  pointerId,
  point: new Vector3(x, 0, 0),
  object: { setPointerCapture: vi.fn() },
  ...extra,
})

describe('usePress', () => {
  it('presses on release from the same pointer, however long it was held', () => {
    const onPress = vi.fn()
    const press = usePress({ disabled: () => false, onPress })
    const down = at(1)
    press.onPointerDown(down)
    expect(down.object!.setPointerCapture).toHaveBeenCalledWith(1)
    expect(onPress).not.toHaveBeenCalled()
    press.onPointerUp(at(2))
    expect(onPress).not.toHaveBeenCalled()
    press.onPointerUp(at(1))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('ignores an up with no down, and a down while disabled', () => {
    let disabled = true
    const onPress = vi.fn()
    const press = usePress({ disabled: () => disabled, onPress })
    press.onPointerUp(at(1))
    press.onPointerDown(at(1))
    disabled = false
    press.onPointerUp(at(1))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('does not press when it became disabled while held, but still reports the release', () => {
    let disabled = false
    const onPress = vi.fn()
    const onRelease = vi.fn()
    const press = usePress({ disabled: () => disabled, onPress, onRelease })
    press.onPointerDown(at(1))
    disabled = true
    press.onPointerUp(at(1))
    expect(onRelease).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  it('a drag past cancelAfter cancels the press (a list scrolls, nothing is selected)', () => {
    const onPress = vi.fn()
    const onCancel = vi.fn()
    const onMove = vi.fn()
    const press = usePress({ disabled: () => false, cancelAfter: 0.01, onPress, onCancel, onMove })
    press.onPointerDown(at(1, 0))
    press.onPointerMove(at(1, 0.005))
    expect(onMove).toHaveBeenCalledTimes(1)
    press.onPointerMove(at(1, 0.02))
    expect(onCancel).toHaveBeenCalledTimes(1)
    press.onPointerUp(at(1, 0.02))
    expect(onPress).not.toHaveBeenCalled()
  })

  it('uses the point on the face for a fingertip, which follows the finger in depth', () => {
    const onCancel = vi.fn()
    const press = usePress({ disabled: () => false, cancelAfter: 0.01, onCancel })
    press.onPointerDown(at(1, 0, { pointOnFace: new Vector3(0, 0, 0) }))
    // Pushing 3 cm into the button is not a drag.
    press.onPointerMove(at(1, 0, { point: new Vector3(0, 0, -0.03), pointOnFace: new Vector3(0.002, 0, 0) }))
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('a lost pointer cancels', () => {
    const onPress = vi.fn()
    const onCancel = vi.fn()
    const press = usePress({ disabled: () => false, onPress, onCancel })
    press.onPointerDown(at(1))
    press.onPointerCancel(at(1))
    press.onPointerUp(at(1))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onPress).not.toHaveBeenCalled()
  })

  // A panel in the z = 0 plane facing +z; the fingertip at depth z (#72).
  const tip = (pointerId: number, z: number): ControlPointerEvent => ({
    pointerId,
    pointerType: 'touch',
    details: { type: 'sphere' },
    pointerPosition: new Vector3(0, 0, z),
    pointOnFace: new Vector3(0, 0, 0),
    object: { setPointerCapture: vi.fn(), matrixWorld: new Matrix4() },
  })

  it('a fingertip pushed through the panel presses once, not again from behind or on the way out', () => {
    vi.useFakeTimers()
    try {
      const onPress = vi.fn()
      const press = usePress({ disabled: () => false, onPress })
      press.onPointerDown(tip(7, 0.025))
      // The touch pointer lets go 3 cm from where it went down: 5 mm behind.
      press.onPointerUp(tip(7, -0.005))
      expect(onPress).toHaveBeenCalledTimes(1)
      // ...and goes down again from behind, then once more as it passes the surface.
      press.onPointerDown(tip(7, -0.02))
      press.onPointerUp(tip(7, 0.04))
      press.onPointerDown(tip(7, 0))
      press.onPointerUp(tip(7, 0.04))
      expect(onPress).toHaveBeenCalledTimes(1)
      // A new poke from the front, a moment later, counts.
      vi.advanceTimersByTime(250)
      press.onPointerDown(tip(7, 0.02))
      press.onPointerUp(tip(7, 0.04))
      expect(onPress).toHaveBeenCalledTimes(2)
      // Other fingertips and quick taps that stay in front are not held back.
      press.onPointerDown(tip(8, 0.02))
      press.onPointerUp(tip(8, 0.04))
      press.onPointerDown(tip(8, 0.02))
      press.onPointerUp(tip(8, 0.04))
      expect(onPress).toHaveBeenCalledTimes(4)
      // A hand's grab sphere is no fingertip: its side of a mesh means nothing.
      press.onPointerDown({ ...tip(9, 0.01), pointerType: 'grab' })
      press.onPointerUp({ ...tip(9, -0.01), pointerType: 'grab' })
      press.onPointerDown({ ...tip(9, -0.01), pointerType: 'grab' })
      press.onPointerUp({ ...tip(9, -0.01), pointerType: 'grab' })
      expect(onPress).toHaveBeenCalledTimes(6)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('fractionAlong', () => {
  // A uikit component's world matrix maps a unit square onto its panel: a 2 m wide panel here.
  const panel = () => {
    const o = new Object3D()
    o.scale.set(2, 1, 1)
    return o
  }

  it('maps the left edge to 0, the centre to 0.5 and the right edge to 1, clamped', () => {
    const p = panel()
    expect(fractionAlong(p, { point: new Vector3(-1, 0, 0) })).toBeCloseTo(0)
    expect(fractionAlong(p, { point: new Vector3(0, 0, 0) })).toBeCloseTo(0.5)
    expect(fractionAlong(p, { point: new Vector3(0.5, 0, 0) })).toBeCloseTo(0.75)
    expect(fractionAlong(p, { point: new Vector3(5, 0, 0) })).toBe(1)
  })

  it('intersects a ray with the panel plane instead of trusting a captured point', () => {
    const p = panel()
    // The captured point sits off the plane; the ray from the controller crosses the plane at x = 0.5.
    const event = { details: { type: 'ray' }, pointerPosition: new Vector3(0.5, 0, 1), point: new Vector3(0.5, 0, 0.4) }
    expect(fractionAlong(p, event)).toBeCloseTo(0.75)
  })

  it('is undefined without a point', () => {
    expect(fractionAlong(panel(), {})).toBeUndefined()
  })
})
