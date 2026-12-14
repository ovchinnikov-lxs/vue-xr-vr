import { computed, defineComponent, h, inject, markRaw, onBeforeUnmount, ref, shallowRef, watch, type PropType } from 'vue'
import { Container, Image } from '@pmndrs/uikit'
import { SRGBColorSpace, VideoTexture } from 'three'
import { useXrTheme } from '../composables/useXrTheme'
import { useXrFrame } from '../composables/useXrFrame'
import { useChildNode, useUikitNode } from '../runtime/node'
import { fractionAlong, usePress, type ControlPointerEvent } from '../runtime/press'
import { useFocusable } from '../runtime/focus'
import { RENDER_LAYER } from '../runtime/context'
import { partsProp } from '../runtime/parts'
import { useComponentStyle } from '../runtime/style'
import { MUTED_ICON, PAUSE_ICON, PLAY_ICON, REPLAY_ICON, VOLUME_ICON } from '../runtime/icons'
import { XrBox } from './XrBox'
import { XrButton } from './XrButton'
import { XrIcon } from './XrIcon'
import { XrSlider } from './XrSlider'
import { XrText } from './XrText'

/** What XrMediaPlayer plays: a URL, a live stream (a camera, a screen share), or a `<video>` element you manage. */
export type XrMediaSource = string | MediaStream | HTMLVideoElement

/** Seconds as `m:ss`, or `h:mm:ss` from an hour. */
export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const s = Math.floor(seconds)
  const two = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

/** Arrow keys seek this far (seconds). */
const SEEK_STEP = 5
/** Up and down change the volume this much. */
const VOLUME_STEP = 0.1

const isVideoElement = (value: unknown): value is HTMLVideoElement =>
  typeof HTMLVideoElement !== 'undefined' && value instanceof HTMLVideoElement

/**
 * A video on a panel, with its controls: play and pause, a seek bar with
 * what is buffered, the time, mute and volume.
 * `<XrMediaPlayer src="/clip.webm" v-model:playing="playing" :width="480" />`
 *
 * Press the picture to play or pause. While it plays, the control bar hides
 * after `autoHide` ms without pointer activity and comes back when a ray or
 * a finger moves over the player; a press on the picture while the bar is
 * hidden only brings it back. Every control works with mouse, controller
 * ray, pinch and fingertip, and with the keyboard once it has focus: Space
 * or Enter plays and pauses, left and right seek 5 s, up and down change
 * the volume.
 *
 * Browsers refuse to start a video with sound before the user has interacted
 * with the page: then it plays muted and emits `update:muted` with `true`.
 *
 * The picture is a three.js `VideoTexture` on a uikit image. The player
 * takes the video's aspect ratio once its metadata loads (16:9 until then),
 * unless `aspect-ratio` is set, which crops the picture to fill (stretches
 * it, for a video element you pass in).
 */
export const XrMediaPlayer = defineComponent({
  name: 'XrMediaPlayer',
  inheritAttrs: false,
  props: {
    /** The video: a URL, a `MediaStream`, or an `HTMLVideoElement` you created (it is not removed or paused on unmount). */
    src: [String, Object] as PropType<XrMediaSource>,
    /** Playing or paused (`v-model:playing`). Set it to start or stop playback. */
    playing: Boolean,
    /** The playhead in seconds (`v-model:current-time`), updated a few times a second while playing. Set it to seek. */
    currentTime: Number,
    /** Volume from 0 to 1 (`v-model:volume`). */
    volume: { type: Number, default: 1 },
    /** Muted (`v-model:muted`). */
    muted: Boolean,
    /** Start from the beginning when it ends. */
    loop: Boolean,
    /** Start playing as soon as it can (muted, if the browser refuses sound). */
    autoplay: Boolean,
    /** The `crossorigin` attribute of the video element: set it (`anonymous`) for videos from another origin, or WebGL cannot use the frames. Read when `src` is set. */
    crossOrigin: String as PropType<'' | 'anonymous' | 'use-credentials'>,
    /** Width divided by height. Unset, the video's own. A different one crops the picture to fill (stretches it, for a video element you pass in). */
    aspectRatio: Number,
    /** Width in dmm. Ignored with `block`. */
    width: { type: Number, default: 480 },
    /** Stretch to the parent's width. */
    block: Boolean,
    /** Show the control bar. Off, the picture still plays and pauses on press. */
    controls: { type: Boolean, default: true },
    /** While playing, hide the control bar after this many ms without pointer activity; 0 keeps it shown. */
    autoHide: { type: Number, default: 3000 },
    /** Escape hatch: raw uikit (`@pmndrs/uikit`) properties, merged last. */
    ui: { type: Object as PropType<Record<string, unknown>>, default: () => ({}) },
    /**
     * Raw uikit properties per inner part, merged after the defaults:
     * `picture` (the video image), `overlay` (the big play sign while paused),
     * `bar` (the control bar), `button` (its buttons), `time`, `seek` (the
     * seek bar's target), `track`, `buffered`, `fill`, `thumb`, `volume` (the volume slider).
     */
    parts: partsProp<'picture' | 'overlay' | 'bar' | 'button' | 'time' | 'seek' | 'track' | 'buffered' | 'fill' | 'thumb' | 'volume'>(),
  },
  emits: {
    /** It started or stopped playing (`v-model:playing`). */
    'update:playing': (_playing: boolean) => true,
    /** The playhead moved, in seconds (`v-model:current-time`). */
    'update:currentTime': (_seconds: number) => true,
    /** The volume changed from its slider or the keyboard (`v-model:volume`). */
    'update:volume': (_volume: number) => true,
    /** Muted or unmuted, by its button or because the browser refused sound (`v-model:muted`). */
    'update:muted': (_muted: boolean) => true,
    /** Playback started. */
    play: () => true,
    /** Playback paused (not at the end). */
    pause: () => true,
    /** Playback reached the end (and does not loop). */
    ended: () => true,
    /** The video failed to load or decode, or to play. */
    error: (_error: MediaError | Error | null) => true,
  },
  setup(props, { emit }) {
    const styled = useComponentStyle('XrMediaPlayer', props)
    const theme = useXrTheme()

    // The video element: ours, made once (for a URL or a stream), or the one passed in.
    let own: HTMLVideoElement | undefined
    const element = shallowRef<HTMLVideoElement>()
    const playing = ref(false)
    const ended = ref(false)
    const time = ref(0)
    const duration = ref(0)
    const buffered = ref(0)
    const volume = ref(props.volume)
    const muted = ref(props.muted)
    const natural = ref<number>()
    const texture = shallowRef<VideoTexture>()
    // A drag on the seek bar: where it would seek to (0-1), shown until release.
    const scrub = ref<number>()
    // Ms since the last pointer activity over the player, counted in frames.
    const idle = ref(0)
    const seekable = computed(() => Number.isFinite(duration.value) && duration.value > 0)

    /** Stops our own element and lets go of its download and decoder. */
    const release = (video: HTMLVideoElement) => {
      video.pause()
      video.removeAttribute('src')
      video.srcObject = null
      video.load()
    }

    watch(
      () => props.src,
      (src) => {
        if (isVideoElement(src)) {
          if (own) release(own)
          element.value = src
          return
        }
        if (typeof HTMLVideoElement === 'undefined') return
        if (!own) {
          own = document.createElement('video')
          own.playsInline = true
          own.preload = 'metadata'
        }
        // Before src: the request is made with the attribute it has then.
        if (props.crossOrigin != null) own.crossOrigin = props.crossOrigin
        else own.removeAttribute('crossorigin')
        if (src == null) {
          own.removeAttribute('src')
          own.srcObject = null
        } else if (typeof src === 'string') {
          own.srcObject = null
          own.src = src
        } else {
          own.removeAttribute('src')
          own.srcObject = src
        }
        element.value = own
      },
      { immediate: true },
    )

    const readBuffered = (video: HTMLVideoElement) => {
      const ranges = video.buffered
      let end = 0
      // The range the playhead is in: what plays without waiting.
      for (let i = 0; i < ranges.length; i++) if (ranges.start(i) <= video.currentTime + 0.1) end = Math.max(end, ranges.end(i))
      buffered.value = end
    }
    const makeTexture = (video: HTMLVideoElement) => {
      texture.value?.dispose()
      texture.value = undefined
      if (!video.videoWidth || !video.videoHeight) return
      natural.value = video.videoWidth / video.videoHeight
      // uikit's object-fit reads the texture source's width and height, which
      // a video element leaves at 0 (its size is videoWidth and videoHeight).
      if (video === own) {
        video.width = video.videoWidth
        video.height = video.videoHeight
      }
      const next = new VideoTexture(video)
      next.colorSpace = SRGBColorSpace
      // uikit sets the texture matrix itself (cover and border insets).
      next.matrixAutoUpdate = false
      if (video.readyState >= 2) next.needsUpdate = true
      texture.value = markRaw(next)
    }

    const play = async () => {
      const video = element.value
      if (!video) return
      try {
        await video.play()
      } catch (error) {
        // Autoplay policy: no sound before the user interacted. Play muted.
        if ((error as Error)?.name === 'NotAllowedError' && !video.muted) {
          setMuted(true)
          try {
            await video.play()
            return
          } catch (again) {
            error = again
          }
        }
        if ((error as Error)?.name === 'AbortError') return
        emit('error', error as Error)
        // No pause event follows a refused play: put the model back.
        if (props.playing && video.paused) emit('update:playing', false)
      }
    }
    const pause = () => element.value?.pause()
    const toggle = () => (playing.value ? pause() : void play())
    // A seek asked for before the metadata loaded, applied once it has.
    let pendingSeek: number | undefined
    // The last time we reported: the parent echoing it back is not a seek.
    let reported: number | undefined
    const report = (seconds: number) => {
      reported = seconds
      emit('update:currentTime', seconds)
    }
    const seekTo = (seconds: number) => {
      const video = element.value
      if (!video || !seekable.value) {
        pendingSeek = seconds
        return
      }
      pendingSeek = undefined
      const next = Math.min(duration.value, Math.max(0, seconds))
      video.currentTime = next
      time.value = next
      report(next)
    }
    const setVolume = (value: number) => {
      const next = Math.round(Math.min(1, Math.max(0, value)) * 100) / 100
      if (element.value) element.value.volume = next
      volume.value = next
      emit('update:volume', next)
      // Turning the volume up is asking for sound.
      if (next > 0 && muted.value) setMuted(false)
    }
    function setMuted(value: boolean) {
      if (element.value) element.value.muted = value
      if (muted.value === value) return
      muted.value = value
      emit('update:muted', value)
    }

    watch(
      element,
      (video, _old, onCleanup) => {
        texture.value?.dispose()
        texture.value = undefined
        if (!video) return
        video.loop = props.loop
        video.volume = volume.value
        video.muted = muted.value
        const sync = () => {
          time.value = video.currentTime
          duration.value = video.duration
          readBuffered(video)
        }
        const on: Record<string, () => void> = {
          loadedmetadata: () => {
            sync()
            makeTexture(video)
            if (pendingSeek != null) seekTo(pendingSeek)
          },
          // A new src (the same element) starts over: paused, without a pause event.
          emptied: () => {
            // One that was playing goes on with the new video, like a playlist.
            const resume = playing.value || props.playing || props.autoplay
            playing.value = false
            ended.value = false
            buffered.value = 0
            natural.value = undefined
            sync()
            if (resume) void play()
          },
          // A paused video shows a new frame after loading and after each seek.
          loadeddata: () => refresh(true),
          seeked: () => refresh(true),
          resize: () => makeTexture(video),
          durationchange: sync,
          progress: () => readBuffered(video),
          timeupdate: () => {
            sync()
            report(video.currentTime)
          },
          play: () => {
            playing.value = true
            ended.value = false
            idle.value = 0
            emit('update:playing', true)
            emit('play')
          },
          pause: () => {
            playing.value = false
            emit('update:playing', false)
            if (!video.ended) emit('pause')
          },
          ended: () => {
            ended.value = true
            emit('ended')
          },
          volumechange: () => {
            volume.value = video.volume
            if (muted.value !== video.muted) {
              muted.value = video.muted
              emit('update:muted', video.muted)
            }
          },
          error: () => emit('error', video.error),
        }
        for (const [type, handler] of Object.entries(on)) video.addEventListener(type, handler)
        playing.value = !video.paused
        sync()
        if (video.readyState >= 1) makeTexture(video)
        if (props.playing || props.autoplay) void play()
        onCleanup(() => {
          for (const [type, handler] of Object.entries(on)) video.removeEventListener(type, handler)
        })
      },
      { immediate: true },
    )

    // The parent drives it through the models; our own echoes change nothing.
    watch(
      () => props.playing,
      // Against the element, not `playing`: that changes only once the play or
      // pause event arrives, so a quick true then false would be lost.
      (value) => value === Boolean(element.value?.paused) && (value ? void play() : pause()),
    )
    watch(
      () => props.currentTime,
      (value) => value != null && value !== reported && seekTo(value),
      { immediate: true },
    )
    watch(
      () => props.volume,
      (value) => value !== volume.value && setVolume(value),
    )
    watch(
      () => props.muted,
      (value) => setMuted(value),
    )
    watch(
      () => props.loop,
      (value) => element.value && (element.value.loop = value),
    )

    onBeforeUnmount(() => {
      texture.value?.dispose()
      if (own) release(own)
    })

    const showBar = computed(
      () => props.controls && (!playing.value || props.autoHide <= 0 || idle.value < props.autoHide || scrub.value != null),
    )
    // New frames reach the texture from here, not only through three's
    // requestVideoFrameCallback: Chromium never calls that for a video that
    // is not in the DOM, and ours is not.
    // Only when the frame changed: the XR loop runs at 72-120 Hz, most video at 24-30 fps.
    let uploadedAt = -1
    const refresh = (force = false) => {
      const video = element.value
      if (!texture.value || !video || video.readyState < 2) return
      if (!force && video.currentTime === uploadedAt) return
      uploadedAt = video.currentTime
      texture.value.needsUpdate = true
    }
    useXrFrame((delta) => {
      if (playing.value) refresh()
      if (playing.value && idle.value < props.autoHide) idle.value += delta
    })
    const wake = () => {
      if (idle.value !== 0) idle.value = 0
    }

    // A press on the picture itself (not on the bar): play or pause, or only bring a hidden bar back.
    let pressedFromHidden = false
    const picturePress = usePress({
      disabled: () => false,
      // A drag across the picture (or a scroll of a list around it) is not a press.
      cancelAfter: 0.01,
      onDown: () => (pressedFromHidden = props.controls && !showBar.value),
      onPress: () => {
        if (!pressedFromHidden) toggle()
        wake()
      },
    })

    // uikit draws images after panels at the same depth, so the picture would
    // cover the bar. The bar and the play sign draw half a render-order step
    // later than the layer they are in, still under popups (one step up).
    const layer = inject(RENDER_LAYER, undefined)
    const baseOrder = () => layer?.value ?? 0

    const { node, render } = useUikitNode(
      (initial) => new Container(initial),
      () => {
        const t = theme.value
        return {
          ...(props.block ? { alignSelf: 'stretch' } : { width: props.width, flexShrink: 0 }),
          aspectRatio: props.aspectRatio ?? natural.value ?? 16 / 9,
          // No overflow: hidden. uikit clips an image inside it away entirely
          // (an absolute child of a clipping parent): the picture rounds its
          // own corners instead.
          borderRadius: t.radius.lg,
          // What shows before the first frame.
          backgroundColor: t.colors.surfaceSunken,
          cursor: 'pointer',
          onPointerDown: (event: ControlPointerEvent) => {
            // Presses on the bar's controls bubble up here: only the picture plays and pauses.
            // Before wake(): the press must see whether the bar was hidden.
            if (event.object === node) picturePress.onPointerDown(event)
            wake()
          },
          onPointerMove: (event: ControlPointerEvent) => {
            wake()
            picturePress.onPointerMove(event)
          },
          onPointerOver: wake,
          onPointerUp: picturePress.onPointerUp,
          onPointerCancel: picturePress.onPointerCancel,
          ...styled.ui,
        }
      },
    )

    // The picture. It takes no pointer events, so presses land on the player itself.
    const pictureProperties = () => ({
      positionType: 'absolute',
      positionTop: 0,
      positionLeft: 0,
      width: '100%',
      height: '100%',
      keepAspectRatio: false,
      // Cover needs the source's size (set on our own element, see makeTexture);
      // a video element passed in fills, at its own ratio unless aspect-ratio is set.
      objectFit: element.value === own ? 'cover' : 'fill',
      borderRadius: theme.value.radius.lg,
      pointerEvents: 'none',
      src: texture.value,
      ...styled.parts.picture,
    })
    const picture = markRaw(new Image(pictureProperties() as never))
    picture.name = 'picture'
    watch(pictureProperties, (next) => picture.resetProperties(next as never))
    node.add(picture)
    onBeforeUnmount(() => picture.dispose())


    useFocusable(node, {
      disabled: () => false,
      activate: () => {
        wake()
        toggle()
      },
      arrow: (key) => {
        wake()
        if (key === 'ArrowLeft' || key === 'ArrowRight') seekTo(time.value + (key === 'ArrowRight' ? SEEK_STEP : -SEEK_STEP))
        else setVolume(volume.value + (key === 'ArrowUp' ? VOLUME_STEP : -VOLUME_STEP))
        return true
      },
      radius: () => theme.value.radius.lg,
    })

    // The seek bar: a press jumps there, a drag scrubs, the release seeks.
    const seekPress = usePress({
      disabled: () => !seekable.value,
      onDown: (event) => {
        const f = fractionAlong(trackNode.value!, event)
        if (f != null) scrub.value = f
      },
      onMove: (event) => {
        const f = fractionAlong(trackNode.value!, event)
        if (f != null) scrub.value = f
      },
      onRelease: (event) => {
        const f = fractionAlong(trackNode.value!, event) ?? scrub.value
        scrub.value = undefined
        if (f != null) seekTo(f * duration.value)
      },
      onCancel: () => (scrub.value = undefined),
    })
    const trackNode = shallowRef<Container>()
    const shown = computed(() => (scrub.value != null ? scrub.value * duration.value : time.value))
    const fraction = (seconds: number) => (seekable.value ? Math.min(1, Math.max(0, seconds / duration.value)) : 0)

    const thumbSize = 20
    const trackHeight = 6

    // The seek bar's own nodes, made once its target box mounts.
    const SeekTrack = defineComponent({
      name: 'XrMediaPlayerSeek',
      setup() {
        const target = useUikitNode(
          (initial) => new Container(initial),
          () => ({
            flexGrow: 1,
            flexShrink: 1,
            height: theme.value.interaction.minTarget,
            flexDirection: 'row',
            alignItems: 'center',
            paddingX: thumbSize / 2,
            cursor: seekable.value ? 'pointer' : 'default',
            ...seekPress,
            ...styled.parts.seek,
          }),
        )
        target.node.name = 'seek'
        const track = useChildNode(target.node, () => {
          const c = theme.value.colors
          return {
            flexGrow: 1,
            height: trackHeight,
            borderRadius: theme.value.radius.full,
            backgroundColor: c.surfaceSunken,
            ...styled.parts.track,
          }
        })
        track.name = 'track'
        trackNode.value = track
        const bufferedNode = useChildNode(track, () => ({
          positionType: 'absolute',
          positionLeft: 0,
          positionTop: 0,
          height: '100%',
          borderRadius: theme.value.radius.full,
          backgroundColor: theme.value.colors.border,
          ...styled.parts.buffered,
          width: `${fraction(buffered.value) * 100}%`,
        }))
        bufferedNode.name = 'buffered'
        const fill = useChildNode(track, () => ({
          positionType: 'absolute',
          positionLeft: 0,
          positionTop: 0,
          height: '100%',
          borderRadius: theme.value.radius.full,
          backgroundColor: theme.value.colors.primary,
          zIndexOffset: 1,
          ...styled.parts.fill,
          width: `${fraction(shown.value) * 100}%`,
        }))
        fill.name = 'fill'
        const thumb = useChildNode(track, () => {
          const c = theme.value.colors
          return {
            positionType: 'absolute',
            width: thumbSize,
            height: thumbSize,
            positionTop: (trackHeight - thumbSize) / 2,
            marginLeft: -thumbSize / 2,
            borderRadius: theme.value.radius.full,
            backgroundColor: c.onPrimary,
            borderWidth: 2,
            borderColor: c.primary,
            transformScale: scrub.value != null ? 1.2 : 1,
            zIndexOffset: 2,
            display: seekable.value ? 'flex' : 'none',
            ...styled.parts.thumb,
            positionLeft: `${fraction(shown.value) * 100}%`,
          }
        })
        thumb.name = 'thumb'
        return () => target.render()
      },
    })

    const timeText = computed(() => {
      const now = formatMediaTime(shown.value)
      return seekable.value ? `${now} / ${formatMediaTime(duration.value)}` : now
    })

    return () => {
      const t = theme.value
      const button = (name: string, icon: typeof PLAY_ICON, onClick: () => void) =>
        h(XrButton, { name, icon, variant: 'ghost', size: 'sm', ui: styled.parts.button, onClick })
      const overlay =
        !playing.value &&
        h(
          XrBox,
          {
            name: 'overlay',
            ui: {
              positionType: 'absolute',
              positionTop: 0,
              positionLeft: 0,
              width: '100%',
              height: '100%',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              renderOrder: baseOrder() + 0.5,
              ...styled.parts.overlay,
            },
          },
          () => [
            h(
              XrBox,
              {
                ui: {
                  width: 80,
                  height: 80,
                  borderRadius: t.radius.full,
                  backgroundColor: t.colors.surface,
                  color: t.colors.text,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              },
              () => [h(XrIcon, { icon: ended.value ? REPLAY_ICON : PLAY_ICON, size: 36 })],
            ),
          ],
        )
      const bar =
        showBar.value &&
        h(
          XrBox,
          {
            name: 'bar',
            ui: {
              positionType: 'absolute',
              positionBottom: 0,
              positionLeft: 0,
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              gap: t.space[2],
              paddingX: t.space[2],
              paddingY: t.space[1],
              backgroundColor: t.colors.surface,
              color: t.colors.text,
              borderBottomLeftRadius: t.radius.lg,
              borderBottomRightRadius: t.radius.lg,
              renderOrder: baseOrder() + 0.5,
              ...styled.parts.bar,
            },
          },
          () => [
            button('play', playing.value ? PAUSE_ICON : ended.value ? REPLAY_ICON : PLAY_ICON, () => {
              wake()
              toggle()
            }),
            h(XrText, { name: 'time', variant: 'caption', text: timeText.value, ui: { flexShrink: 0, ...styled.parts.time } }),
            h(SeekTrack),
            button('mute', muted.value || volume.value === 0 ? MUTED_ICON : VOLUME_ICON, () => {
              wake()
              if (volume.value === 0) setVolume(0.5)
              else setMuted(!muted.value)
            }),
            h(XrSlider, {
              name: 'volume',
              modelValue: muted.value ? 0 : volume.value,
              min: 0,
              max: 1,
              step: 0.05,
              width: 96,
              ui: styled.parts.volume,
              'onUpdate:modelValue': (value: number) => {
                wake()
                setVolume(value)
              },
            }),
          ],
        )
      return render([overlay || null, bar || null])
    }
  },
})
