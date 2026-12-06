import { afterEach, describe, expect, it, vi } from 'vitest'
import { darkTheme } from '@vue-xr-ui/tokens'
import { recordingRecognizer, webSpeechRecognizer, type XrSpeechSession } from '../src/runtime/speech'
import { dropUndefined, layoutToUikit, space } from '../src/runtime/layout'
import { sample } from '../src/runtime/decor'
import { interFontFamily } from '../src/runtime/fonts'

const session = (lang = 'ru-RU') => ({ lang, onPartial: vi.fn(), onResult: vi.fn(), onError: vi.fn(), onEnd: vi.fn() }) satisfies XrSpeechSession
const flush = () => new Promise((r) => setTimeout(r, 0))

afterEach(() => vi.unstubAllGlobals())

describe('webSpeechRecognizer', () => {
  class FakeRecognition {
    static last: FakeRecognition
    static failStart = false
    lang = ''
    interimResults = false
    continuous = true
    onresult: ((e: unknown) => void) | null = null
    onerror: ((e: { error: string }) => void) | null = null
    onend: (() => void) | null = null
    stop = vi.fn(() => this.onend?.())
    constructor() {
      FakeRecognition.last = this
    }
    start() {
      if (FakeRecognition.failStart) throw new Error('not allowed')
    }
  }

  it('is undefined outside a browser and in browsers without the API', () => {
    expect(webSpeechRecognizer()).toBeUndefined()
    vi.stubGlobal('window', {})
    expect(webSpeechRecognizer()).toBeUndefined()
  })

  it('listens in the layout language and reports partial and final text', () => {
    vi.stubGlobal('window', { webkitSpeechRecognition: FakeRecognition })
    const s = session('en-US')
    const handle = webSpeechRecognizer()!.start(s)
    const r = FakeRecognition.last
    expect([r.lang, r.interimResults, r.continuous]).toEqual(['en-US', true, false])
    r.onresult!({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: 'hel' } }, { isFinal: false, 0: { transcript: 'lo' } }] })
    expect(s.onPartial).toHaveBeenLastCalledWith('hello')
    r.onresult!({ resultIndex: 1, results: [{ isFinal: true, 0: { transcript: 'x' } }, { isFinal: true, 0: { transcript: 'hello' } }] })
    expect(s.onResult).toHaveBeenCalledWith('hello')
    expect(s.onResult).toHaveBeenCalledTimes(1)
    expect(s.onPartial).toHaveBeenLastCalledWith('')
    handle.stop()
    r.onend!()
    expect(s.onEnd).toHaveBeenCalledTimes(1)
  })

  it('hides "no-speech" and "aborted", reports other errors', () => {
    vi.stubGlobal('window', { SpeechRecognition: FakeRecognition })
    const s = session()
    webSpeechRecognizer()!.start(s)
    FakeRecognition.last.onerror!({ error: 'no-speech' })
    FakeRecognition.last.onerror!({ error: 'aborted' })
    expect(s.onError).not.toHaveBeenCalled()
    FakeRecognition.last.onerror!({ error: 'not-allowed' })
    expect(s.onError).toHaveBeenCalledWith('not-allowed')
  })

  it('a browser that refuses to start reports the error and ends once', () => {
    vi.stubGlobal('window', { SpeechRecognition: FakeRecognition })
    FakeRecognition.failStart = true
    const s = session()
    webSpeechRecognizer()!.start(s)
    FakeRecognition.failStart = false
    FakeRecognition.last.onend!()
    expect(s.onError).toHaveBeenCalledWith('Error: not allowed')
    expect(s.onEnd).toHaveBeenCalledTimes(1)
  })
})

describe('recordingRecognizer', () => {
  class FakeRecorder {
    static last: FakeRecorder
    state = 'inactive'
    mimeType = 'audio/webm'
    ondataavailable: ((e: { data: Blob }) => void) | null = null
    onstop: (() => Promise<void>) | null = null
    constructor(public stream: unknown) {
      FakeRecorder.last = this
    }
    start() {
      this.state = 'recording'
    }
    stop() {
      this.state = 'inactive'
      this.ondataavailable?.({ data: new Blob(['abc']) })
      void this.onstop?.()
    }
  }
  const track = { stop: vi.fn() }
  const media = (result: Promise<unknown>) => {
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(() => result) } })
    vi.stubGlobal('MediaRecorder', FakeRecorder)
  }
  const stream = { getTracks: () => [track] }

  it('records until stop, then types what transcribe returns and releases the mic', async () => {
    media(Promise.resolve(stream))
    const transcribe = vi.fn(async (audio: Blob, lang: string) => `${await audio.text()}:${lang}`)
    const s = session('de-DE')
    const handle = recordingRecognizer(transcribe).start(s)
    await flush()
    expect(FakeRecorder.last.state).toBe('recording')
    track.stop.mockClear()
    handle.stop()
    await flush()
    expect(s.onPartial).toHaveBeenCalledWith('…')
    expect(s.onResult).toHaveBeenCalledWith('abc:de-DE')
    expect(track.stop).toHaveBeenCalled()
    expect(s.onEnd).toHaveBeenCalledTimes(1)
  })

  it('types nothing for empty text and reports a failed transcription', async () => {
    media(Promise.resolve(stream))
    const empty = session()
    recordingRecognizer(async () => '').start(empty).stop()
    await flush()
    // stop() before the mic opened: ends without recording.
    expect(empty.onEnd).toHaveBeenCalledTimes(1)
    expect(empty.onResult).not.toHaveBeenCalled()

    const s = session()
    const handle = recordingRecognizer(async () => {
      throw new Error('server down')
    }).start(s)
    await flush()
    handle.stop()
    await flush()
    expect(s.onError).toHaveBeenCalledWith('Error: server down')
    expect(s.onEnd).toHaveBeenCalledTimes(1)

    const quiet = session()
    const h2 = recordingRecognizer(async () => '').start(quiet)
    await flush()
    h2.stop()
    await flush()
    expect(quiet.onResult).not.toHaveBeenCalled()
    expect(quiet.onEnd).toHaveBeenCalledTimes(1)
  })

  it('reports a denied microphone by its DOMException name', async () => {
    media(Promise.reject(new DOMException('denied', 'NotAllowedError')))
    const s = session()
    recordingRecognizer(vi.fn()).start(s)
    await flush()
    expect(s.onError).toHaveBeenCalledWith('NotAllowedError')
    expect(s.onEnd).toHaveBeenCalledTimes(1)
    media(Promise.reject('weird'))
    const other = session()
    recordingRecognizer(vi.fn()).start(other)
    await flush()
    expect(other.onError).toHaveBeenCalledWith('weird')
  })
})

describe('layout props', () => {
  it('spacing: a step on the scale, a "12px" string, or a number past the scale', () => {
    expect(space(darkTheme, undefined)).toBeUndefined()
    expect(space(darkTheme, 2)).toBe(darkTheme.space[2])
    expect(space(darkTheme, '12px')).toBe(12)
    expect(space(darkTheme, 99)).toBe(99)
  })

  it('maps flex props to uikit and leaves out the unset ones', () => {
    expect(layoutToUikit(darkTheme, { direction: 'row', wrap: true, gap: 1, grow: 1, width: '50%' })).toEqual({
      flexDirection: 'row',
      gap: darkTheme.space[1],
      flexWrap: 'wrap',
      flexGrow: 1,
      width: '50%',
    })
    expect(layoutToUikit(darkTheme, { direction: 'column', wrap: false })).toEqual({ flexDirection: 'column' })
    expect(dropUndefined({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null })
  })
})

describe('decor animation sample', () => {
  it('eases sine by default, linear and blink on request, with offset and unit', () => {
    expect(sample([{ property: 'opacity', from: 0, to: 1, period: 2 }], 0).opacity).toBeCloseTo(0)
    expect(sample([{ property: 'opacity', from: 0, to: 1, period: 2 }], 1).opacity).toBeCloseTo(1)
    expect(sample([{ property: 'x', from: 0, to: 10, period: 4, ease: 'linear' }], 1).x).toBeCloseTo(2.5)
    expect(sample([{ property: 'x', from: 0, to: 10, period: 4, ease: 'linear', offset: 0.5 }], 1).x).toBeCloseTo(7.5)
    expect(sample([{ property: 'o', from: 0, to: 1, period: 1, ease: 'blink' }], 0.25).o).toBe(1)
    expect(sample([{ property: 'o', from: 0, to: 1, period: 1, ease: 'blink' }], 0.75).o).toBe(0)
    expect(sample([{ property: 'w', from: 0, to: 100, period: 4, ease: 'linear', unit: '%' }], 2).w).toBe('50%')
    // Negative time wraps into 0..1.
    expect(sample([{ property: 'x', from: 0, to: 10, period: 4, ease: 'linear' }], -1).x).toBeCloseTo(7.5)
  })
})

describe('Inter font family', () => {
  it('loads each weight with its glyph metrics and its own atlas page', async () => {
    for (const [weight, load] of Object.entries(interFontFamily)) {
      const font = (await load()) as { pages: string[]; chars?: unknown[] }
      expect(font.pages).toHaveLength(1)
      expect(font.pages[0]).toMatch(/inter-\d00\.webp$/)
      expect(Array.isArray(font.chars), weight).toBe(true)
    }
  })
})
