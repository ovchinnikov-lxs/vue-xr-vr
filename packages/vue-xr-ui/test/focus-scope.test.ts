import { describe, expect, it, vi } from 'vitest'
import { Object3D } from 'three'
import { createFocusScope } from '../src/runtime/modal'
import type { TextTarget } from '../src/runtime/text-target'

const field = (node: Object3D): TextTarget & { blur: ReturnType<typeof vi.fn>; focus: ReturnType<typeof vi.fn> } => ({
  insert() {},
  deleteBackward() {},
  submit() {},
  textBeforeCaret: () => '',
  node,
  focus: vi.fn(),
  blur: vi.fn(),
  focused: () => true,
})

describe('focus scope', () => {
  it('a dialog in one scene does not block fields in another', () => {
    const a = createFocusScope()
    const b = createFocusScope()
    const dialog = new Object3D()
    const fieldInB = new Object3D()
    a.openModal(dialog)
    expect(a.inTopModal(fieldInB)).toBe(false)
    expect(b.inTopModal(fieldInB)).toBe(true)
    expect(b.modalStack.value).toHaveLength(0)
  })

  it('opening a dialog takes focus from a field outside it, closing gives it back', () => {
    const scope = createFocusScope()
    const scene = new Object3D()
    const node = new Object3D()
    scene.add(node)
    const target = field(node)
    scope.activeTextTarget.value = target
    const dialog = new Object3D()
    scope.openModal(dialog)
    expect(target.blur).toHaveBeenCalled()
    expect(scope.activeTextTarget.value).toBeUndefined()
    scope.closeModal(dialog)
    expect(scope.activeTextTarget.value).toBe(target)
    expect(target.focus).toHaveBeenCalled()
  })

  it('keeps the active field per scene', () => {
    const a = createFocusScope()
    const b = createFocusScope()
    a.activeTextTarget.value = field(new Object3D())
    expect(b.activeTextTarget.value).toBeUndefined()
  })

  it('a field inside the top dialog may take focus; one under it may not', () => {
    const scope = createFocusScope()
    const lower = new Object3D()
    const upper = new Object3D()
    const inUpper = new Object3D()
    const inLower = new Object3D()
    upper.add(inUpper)
    lower.add(inLower)
    scope.openModal(lower)
    scope.openModal(upper)
    expect(scope.inTopModal(inUpper)).toBe(true)
    expect(scope.inTopModal(inLower)).toBe(false)
  })
})
