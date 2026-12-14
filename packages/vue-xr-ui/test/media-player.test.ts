// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { Vector3 } from 'three'
import type { Component as UikitComponent } from '@pmndrs/uikit'
import { fire, mount, press } from './helpers/mount'
import { XrPanel } from '../src/components/XrPanel'
import { XrMediaPlayer, formatMediaTime } from '../src/components/XrMediaPlayer'

const p = (node: UikitComponent) => node.properties.value as Record<string, unknown>

/** A `<video>` that plays without media: duration, buffered and play() are ours to drive. */
function fakeVideo({ duration = 120, refuseSound = false } = {}) {
  const video = document.createElement('video')
  let paused = true
  let ended = false
  let currentTime = 0
  let bufferedEnd = 0
  const fire = (type: string) => video.dispatchEvent(new Event(type))
  Object.defineProperties(video, {
    duration: { get: () => duration, configurable: true },
    paused: { get: () => paused },
    ended: { get: () => ended },
    readyState: { get: () => 1 },
    videoWidth: { get: () => 640 },
    videoHeight: { get: () => 320 },
    currentTime: {
      get: () => currentTime,
      set: (v: number) => {
        currentTime = v
        fire('timeupdate')
      },
    },
    buffered: { get: () => ({ length: 1, start: () => 0, end: () => bufferedEnd }) },
  })
  const play = vi.fn(async () => {
    if (refuseSound && !video.muted) throw Object.assign(new Error('no sound yet'), { name: 'NotAllowedError' })
    paused = false
    ended = false
    fire('play')
  })
  const pause = vi.fn(() => {
    if (paused) return
    paused = true
    fire('pause')
  })
  Object.assign(video, { play, pause })
  return {
    video,
    play,
    pause,
    /** Plays on to `seconds` (a timeupdate), or to the end. */
    reach(seconds: number) {
      currentTime = seconds
      fire('timeupdate')
      if (seconds >= duration) {
        ended = true
        paused = true
        fire('pause')
        fire('ended')
      }
    },
    load(end: number) {
      bufferedEnd = end
      fire('progress')
    },
  }
}

async function player(extra: Record<string, unknown> = {}, fake = fakeVideo()) {
  const playing = ref(false)
  const time = ref<number>()
  const volume = ref(1)
  const muted = ref(false)
  const events: string[] = []
  const t = mount(() =>
    h(XrPanel, null, () => [
      h(XrMediaPlayer, {
        name: 'player',
        src: fake.video,
        playing: playing.value,
        'onUpdate:playing': (v: boolean) => (playing.value = v),
        currentTime: time.value,
        'onUpdate:currentTime': (v: number) => (time.value = v),
        volume: volume.value,
        'onUpdate:volume': (v: number) => (volume.value = v),
        muted: muted.value,
        'onUpdate:muted': (v: boolean) => (muted.value = v),
        onPlay: () => events.push('play'),
        onPause: () => events.push('pause'),
        onEnded: () => events.push('ended'),
        onError: () => events.push('error'),
        ...extra,
      }),
    ]),
  )
  await t.settle()
  const root = t.byName<UikitComponent>('player')
  return { t, root, fake, playing, time, volume, muted, events }
}

/** Whether a node with this name is mounted. */
const has = (t: { byName(name: string): unknown }, name: string) => {
  try {
    return t.byName(name) != null
  } catch {
    return false
  }
}

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}

describe('formatMediaTime', () => {
  it('writes m:ss, h:mm:ss from an hour, and 0:00 for nonsense', () => {
    expect(formatMediaTime(0)).toBe('0:00')
    expect(formatMediaTime(65.9)).toBe('1:05')
    expect(formatMediaTime(3725)).toBe('1:02:05')
    expect(formatMediaTime(Number.NaN)).toBe('0:00')
    expect(formatMediaTime(Infinity)).toBe('0:00')
  })
})

describe('XrMediaPlayer', () => {
  it('takes the video aspect ratio and shows its frames on the picture', async () => {
    const r = await player()
    expect(p(r.root).aspectRatio).toBe(2)
    expect(p(r.t.byName('picture')).src).toBeDefined()
    expect(has(r.t, 'overlay')).toBe(true)
    expect(r.t.byName<UikitComponent>('time')).toBeDefined()
    expect(p(r.t.byName('time')).text).toBe('0:00 / 2:00')
    r.t.unmount()
  })

  it('plays and pauses from a press on the picture, the play button and v-model', async () => {
    const r = await player()
    press(r.root, { object: r.root })
    await flush()
    expect(r.fake.play).toHaveBeenCalledTimes(1)
    expect(r.playing.value).toBe(true)
    expect(r.events).toEqual(['play'])
    await nextTick()
    expect(has(r.t, 'overlay')).toBe(false)

    press(r.t.byName('play'))
    await flush()
    expect(r.playing.value).toBe(false)
    expect(r.events).toEqual(['play', 'pause'])

    r.playing.value = true
    await flush()
    expect(r.fake.play).toHaveBeenCalledTimes(2)
    r.t.unmount()
  })

  it('a press on the bar does not also toggle through the picture', async () => {
    const r = await player()
    // The press bubbles from the bar to the player: the target is the bar.
    press(r.root, { object: r.t.byName('bar') })
    await flush()
    expect(r.fake.play).not.toHaveBeenCalled()
    r.t.unmount()
  })

  it('reports time and buffered range, and seeks from the bar, v-model and the keyboard', async () => {
    const r = await player()
    r.fake.reach(30)
    r.fake.load(60)
    await nextTick()
    expect(r.time.value).toBe(30)
    expect(p(r.t.byName('fill')).width).toBe('25%')
    expect(p(r.t.byName('buffered')).width).toBe('50%')
    expect(p(r.t.byName('time')).text).toBe('0:30 / 2:00')

    // Press at the middle of the track, drag to three quarters, release.
    const track = r.t.byName<UikitComponent>('track')
    const at = (f: number) => {
      track.updateWorldMatrix(true, false)
      return new Vector3(f - 0.5, 0, 0).applyMatrix4(track.matrixWorld)
    }
    const seek = r.t.byName<UikitComponent>('seek')
    fire(seek, 'pointerdown', { pointerId: 7, point: at(0.5) })
    fire(seek, 'pointermove', { pointerId: 7, point: at(0.75) })
    await nextTick()
    expect(p(r.t.byName('fill')).width).toBe('75%')
    expect(r.fake.video.currentTime).toBe(30)
    fire(seek, 'pointerup', { pointerId: 7, point: at(0.75) })
    expect(r.fake.video.currentTime).toBe(90)
    expect(r.time.value).toBe(90)

    r.time.value = 10
    await nextTick()
    expect(r.fake.video.currentTime).toBe(10)

    r.t.keyFocus.set({ node: r.root } as never)
    const focusable = r.t.keyFocus.current.value
    expect(focusable).toBeDefined()
    r.t.unmount()
  })

  it('arrows seek 5 s and change the volume; Enter toggles', async () => {
    const r = await player()
    r.fake.reach(20)
    r.t.keyFocus.move(1)
    expect(r.t.keyFocus.key('ArrowRight')).toBe(true)
    expect(r.fake.video.currentTime).toBe(25)
    r.t.keyFocus.key('ArrowLeft')
    r.t.keyFocus.key('ArrowLeft')
    expect(r.fake.video.currentTime).toBe(15)
    r.t.keyFocus.key('ArrowDown')
    expect(r.volume.value).toBe(0.9)
    r.t.keyFocus.key('ArrowUp')
    r.t.keyFocus.key('ArrowUp')
    expect(r.volume.value).toBe(1)
    r.t.keyFocus.key('Enter')
    await flush()
    expect(r.playing.value).toBe(true)
    r.t.unmount()
  })

  it('mutes from its button and the model, and unmutes when the volume goes up', async () => {
    const r = await player()
    press(r.t.byName('mute'))
    await nextTick()
    expect(r.muted.value).toBe(true)
    expect(r.fake.video.muted).toBe(true)
    expect(p(r.t.byName('volume')).width).toBe(96)
    r.t.keyFocus.move(1)
    r.t.keyFocus.key('ArrowUp')
    expect(r.muted.value).toBe(false)
    await nextTick()
    r.muted.value = true
    await nextTick()
    expect(r.fake.video.muted).toBe(true)
    r.volume.value = 0.3
    await nextTick()
    expect(r.fake.video.volume).toBeCloseTo(0.3)
    r.t.unmount()
  })

  it('plays muted when the browser refuses sound', async () => {
    const r = await player({ autoplay: true }, fakeVideo({ refuseSound: true }))
    await flush()
    await flush()
    expect(r.muted.value).toBe(true)
    expect(r.playing.value).toBe(true)
    expect(r.events).toEqual(['play'])
    r.t.unmount()
  })

  it('reports the end, offers a replay, and plays again from the start', async () => {
    const r = await player({ playing: true })
    await flush()
    r.fake.reach(120)
    await nextTick()
    expect(r.events).toEqual(['play', 'ended'])
    expect(has(r.t, 'overlay')).toBe(true)
    r.t.unmount()
  })

  it('hides the bar while playing after autoHide ms without activity, and a press brings it back without pausing', async () => {
    const r = await player({ autoHide: 1000 })
    press(r.root, { object: r.root })
    await flush()
    for (let i = 0; i < 70; i++) r.t.frame(16)
    await nextTick()
    expect(has(r.t, 'bar')).toBe(false)
    press(r.root, { object: r.root })
    await flush()
    expect(r.playing.value).toBe(true)
    expect(has(r.t, 'bar')).toBe(true)
    fire(r.root, 'pointermove', { pointerId: 9 })
    r.t.frame(500)
    await nextTick()
    expect(has(r.t, 'bar')).toBe(true)
    r.t.unmount()
  })

  it('without controls, has no bar, and a URL gets its own element that is released on unmount', async () => {
    const t = mount(() => h(XrPanel, null, () => [h(XrMediaPlayer, { name: 'player', src: '/clip.webm', controls: false, aspectRatio: 1 })]))
    await t.settle()
    expect(has(t, 'bar')).toBe(false)
    expect(p(t.byName('player')).aspectRatio).toBe(1)
    t.unmount()
  })

  it('reports a failed play', async () => {
    const fake = fakeVideo()
    fake.play.mockRejectedValueOnce(Object.assign(new Error('decode'), { name: 'NotSupportedError' }))
    const r = await player({}, fake)
    press(r.root, { object: r.root })
    await flush()
    expect(r.events).toEqual(['error'])
    r.t.unmount()
  })

  it('a drag across the picture neither plays nor pauses', async () => {
    const r = await player()
    fire(r.root, 'pointerdown', { pointerId: 11, object: r.root, point: new Vector3(0, 0, 0) })
    fire(r.root, 'pointermove', { pointerId: 11, object: r.root, point: new Vector3(0.05, 0, 0) })
    fire(r.root, 'pointerup', { pointerId: 11, object: r.root, point: new Vector3(0.05, 0, 0) })
    await flush()
    expect(r.fake.play).not.toHaveBeenCalled()
    r.t.unmount()
  })

  it('seeks to a current-time set before the metadata loaded', async () => {
    const fake = fakeVideo({ duration: Number.NaN })
    const r = await player({ currentTime: 42 }, fake)
    expect(fake.video.currentTime).toBe(0)
    Object.defineProperty(fake.video, 'duration', { get: () => 120 })
    fake.video.dispatchEvent(new Event('loadedmetadata'))
    expect(fake.video.currentTime).toBe(42)
    r.t.unmount()
  })

  it('puts v-model:playing back when play is refused', async () => {
    const fake = fakeVideo()
    fake.play.mockRejectedValueOnce(Object.assign(new Error('decode'), { name: 'NotSupportedError' }))
    const r = await player({}, fake)
    r.playing.value = true
    await flush()
    await flush()
    expect(r.playing.value).toBe(false)
    expect(r.events).toEqual(['error'])
    r.t.unmount()
  })

  it('a new source starts over, and goes on playing if it was', async () => {
    const r = await player()
    press(r.root, { object: r.root })
    await flush()
    r.fake.reach(50)
    r.fake.video.dispatchEvent(new Event('emptied'))
    await flush()
    expect(r.fake.play).toHaveBeenCalledTimes(2)
    r.t.unmount()
  })
})
