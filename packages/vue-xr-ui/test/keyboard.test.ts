// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref, shallowRef } from 'vue'
import { Object3D, Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { fire, mount, press } from './helpers/mount'
import { XrKeyboard, type XrKeyboardLayout } from '../src/components/XrKeyboard'
import { XrPanel } from '../src/components/XrPanel'
import { XrTextField } from '../src/components/XrTextField'
import { XR_CONTROLLER } from '../src/runtime/context'
import type { XrSpeechRecognizer, XrSpeechSession } from '../src/runtime/speech'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function keyboard(extra: Record<string, unknown> = {}, opts: { model?: boolean; appProvides?: Array<[unknown, unknown]> } = {}) {
  const model = ref<string | undefined>(opts.model === false ? undefined : '')
  const events: unknown[] = []
  const t = mount(
    () =>
      h(XrKeyboard, {
        name: 'kb',
        ...(opts.model === false ? {} : { modelValue: model.value, 'onUpdate:modelValue': (v: string) => (model.value = v) }),
        onKey: (k: string) => events.push(k),
        onEnter: () => events.push('enter!'),
        'onUpdate:layout': (i: number) => events.push(['layout', i]),
        onVoiceError: (e: string) => events.push(['voiceError', e]),
        ...extra,
      }),
    [],
    opts.appProvides,
  )
  await t.settle()
  const key = (name: string) => t.byName<UikitComponent>(`key-${name}`)
  const label = (name: string) => {
    const text = key(name).children.find((c) => c.constructor.name === 'Text') as UikitComponent | undefined
    return text ? String(text.properties.value.text) : ''
  }
  const tap = async (name: string) => {
    press(key(name))
    await nextTick()
  }
  return { t, model, events, key, label, tap }
}

describe('XrKeyboard', () => {
  it('types characters, space and punctuation into v-model; Enter emits enter', async () => {
    const k = await keyboard()
    await k.tap('h')
    await k.tap('i')
    await k.tap('space')
    await k.tap('.')
    await k.tap('enter')
    expect(k.model.value).toBe('hi .')
    expect(k.events).toEqual(['h', 'i', ' ', '.', 'Enter', 'enter!'])
  })

  it('backspace deletes on press and repeats while held; a held key slid off does not type', async () => {
    vi.useFakeTimers()
    const k = await keyboard()
    k.model.value = 'abcdef😀'
    await nextTick()
    const back = k.key('backspace')
    fire(back, 'pointerdown', { pointerId: 1 })
    await nextTick()
    expect(k.model.value).toBe('abcdef')
    vi.advanceTimersByTime(500 + 70 * 2)
    await nextTick()
    fire(back, 'pointerup', { pointerId: 1 })
    const after = k.model.value!
    expect(after.length).toBeLessThan(6)
    vi.advanceTimersByTime(1000)
    expect(k.model.value).toBe(after)
    // Slide off a letter: cancelled, nothing typed.
    const a = k.key('a')
    fire(a, 'pointerdown', { pointerId: 2, point: new Vector3() })
    fire(a, 'pointermove', { pointerId: 2, point: new Vector3(0.1, 0, 0) })
    fire(a, 'pointerup', { pointerId: 2, point: new Vector3(0.1, 0, 0) })
    fire(back, 'pointerdown', { pointerId: 3 })
    fire(back, 'pointercancel', { pointerId: 3 })
    expect(k.events.filter((e) => e === 'a')).toEqual([])
  })

  it('shift: once for one letter, a double tap locks, a third tap turns it off', async () => {
    const k = await keyboard({ digits: false })
    await k.tap('shift')
    expect(k.label('q')).toBe('Q')
    await k.tap('q')
    await k.tap('q')
    expect(k.model.value).toBe('Qq')
    await k.tap('shift')
    await k.tap('shift')
    expect(k.label('shift')).toBe('⇪')
    await k.tap('w')
    await k.tap('w')
    expect(k.model.value).toBe('QqWW')
    await k.tap('shift')
    expect(k.label('shift')).toBe('⇧')
    expect(() => k.key('1')).toThrow()
  })

  it('switches layouts (keeping the symbols page out) and pages of symbols', async () => {
    const k = await keyboard()
    expect(k.label('layout')).toBe('EN')
    expect(k.label('space')).toBe('English')
    await k.tap('layout')
    expect(k.events).toContainEqual(['layout', 1])
    expect(k.label('layout')).toBe('RU')
    await k.tap('й')
    await k.tap('symbols')
    expect(k.label('symbols')).toBe('ABC')
    await k.tap('#')
    await k.tap('symbols')
    await k.tap('layout')
    expect(k.label('layout')).toBe('EN')
    expect(k.model.value).toBe('й#')
  })

  it('custom layouts with their own punctuation; unknown names warn and fall back to English', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const custom: XrKeyboardLayout = { label: 'XX', rows: ['abc', 'def'], punctuation: ['!', '?'] }
    const k = await keyboard({ layouts: [custom], symbols: false, voice: false, spaceLabel: false, enterLabel: 'Go', keySize: 40 })
    await k.tap('!')
    expect(k.model.value).toBe('!')
    expect(k.label('enter')).toBe('Go')
    expect(() => k.key('layout')).toThrow()
    expect(() => k.key('symbols')).toThrow()
    expect(k.label('space')).toBe('')
    // On its own the keyboard has room for full-size keys: a letter key is keySize square.
    await k.t.settle()
    const [w, h] = k.key('a').size.value!
    expect(w).toBeCloseTo(40, 0)
    expect(h).toBeCloseTo(40, 0)
    const bad = await keyboard({ layouts: ['zz' as never] })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"zz"'))
    expect(bad.label('space')).toBe('English')
    warn.mockRestore()
  })

  it('without v-model it types into the focused text field', async () => {
    const value = ref('ab')
    const submitted: string[] = []
    const t = mount(() => [
      h(XrPanel, null, () => [h(XrTextField, { name: 'f', modelValue: value.value, 'onUpdate:modelValue': (v: string) => (value.value = v), onSubmit: (v: string) => submitted.push(v) })]),
      h(XrKeyboard, { name: 'kb', voice: false }),
    ])
    await t.settle()
    // Nothing focused: keys go nowhere.
    press(t.byName('key-x'))
    t.keyFocus.move(1)
    press(t.byName('key-x'))
    await nextTick()
    press(t.byName('key-backspace'))
    await nextTick()
    press(t.byName('key-y'))
    await nextTick()
    press(t.byName('key-enter'))
    expect(value.value).toBe('aby')
    expect(submitted).toEqual(['aby'])
  })

  it('above an open dialog it draws over the backdrop', async () => {
    const t = mount(() => h(XrKeyboard, { name: 'kb', voice: false }))
    await t.settle()
    const dialog = new Object3D()
    t.scene.add(dialog)
    t.focusScope.modalLayers.set(dialog, 111)
    t.focusScope.openModal(dialog)
    await nextTick()
    expect(t.byName<UikitComponent>('kb').properties.value.renderOrder).toBe(0)
    // Only while it types into a field in that dialog.
    const field = new Object3D()
    dialog.add(field)
    t.focusScope.activeTextTarget.value = { node: field, insert() {}, deleteBackward() {}, submit() {}, textBeforeCaret: () => '' }
    await nextTick()
    expect(t.byName<UikitComponent>('kb').properties.value.renderOrder).toBe(112)
  })

  it('hides itself when the headset has a system keyboard, unless bound to v-model', async () => {
    const controller = { systemKeyboard: ref(true), session: shallowRef() }
    const k = await keyboard({ voice: false }, { model: false, appProvides: [[XR_CONTROLLER, controller]] })
    expect(k.t.byName<UikitComponent>('kb').properties.value.display).toBe('none')
    const bound = await keyboard({ voice: false }, { appProvides: [[XR_CONTROLLER, controller]] })
    expect(bound.t.byName<UikitComponent>('kb').properties.value.display).not.toBe('none')
  })

  describe('voice', () => {
    function recognizer() {
      let session: XrSpeechSession | undefined
      const stop = vi.fn(() => session?.onEnd())
      const r: XrSpeechRecognizer = { start: vi.fn((s) => ((session = s), { stop })) }
      return { r, stop, session: () => session! }
    }

    it('listens in the layout language, shows what it hears and types the result with a space', async () => {
      const v = recognizer()
      const k = await keyboard({ voice: v.r })
      k.model.value = 'hello'
      await k.tap('layout')
      await k.tap('voice')
      expect(v.session().lang).toBe('ru-RU')
      expect(k.label('space')).toBe('Listening…')
      v.session().onPartial('при')
      await nextTick()
      expect(k.label('space')).toBe('при')
      v.session().onResult('  привет ')
      v.session().onResult('   ')
      v.session().onEnd()
      await nextTick()
      expect(k.model.value).toBe('hello привет')
      expect(k.label('space')).toBe('Русский')
    })

    it('a second tap stops listening; switching layouts or unmounting stops too', async () => {
      const v = recognizer()
      const k = await keyboard({ voice: v.r })
      await k.tap('voice')
      await k.tap('voice')
      expect(v.stop).toHaveBeenCalledTimes(1)
      await k.tap('voice')
      await k.tap('layout')
      expect(v.stop).toHaveBeenCalledTimes(2)
      await k.tap('voice')
      k.t.unmount()
      expect(v.stop).toHaveBeenCalledTimes(3)
    })

    it('shows a readable error on the space bar for a few seconds', async () => {
      vi.useFakeTimers()
      const v = recognizer()
      const k = await keyboard({ voice: v.r })
      const cases: Array<[string, string]> = [
        ['not-allowed', 'Microphone not allowed'],
        ['network', 'Voice input needs a network'],
        ['NotFoundError', 'No microphone'],
        ['weird', 'Voice input failed'],
      ]
      for (const [error, text] of cases) {
        await k.tap('voice')
        v.session().onError(error)
        v.session().onEnd()
        await nextTick()
        expect(k.label('space')).toBe(text)
      }
      expect(k.events).toContainEqual(['voiceError', 'weird'])
      vi.advanceTimersByTime(3000)
      await nextTick()
      expect(k.label('space')).toBe('English')
    })

    it('uses the browser speech API by default, with no mic key when there is none', async () => {
      const none = await keyboard()
      expect(() => none.key('voice')).toThrow()
      class Recognition {
        start() {}
        stop() {}
      }
      vi.stubGlobal('SpeechRecognition', Recognition)
      ;(window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = Recognition
      const k = await keyboard()
      expect(k.key('voice')).toBeTruthy()
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition
    })
  })
})
