import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { MotionTokens } from '@vue-xr-ui/tokens'
import type { FrameHub } from './context'

/**
 * The theme's entrance (`theme.motion.enter`) for a layout root: animated
 * uikit properties merged over the root's own while it runs, then nothing.
 * It plays when the root mounts shown and each time it is shown again (a
 * dialog keeps its node and toggles `display`). Reduced motion skips it.
 */
export function useEnterMotion(
  motion: () => MotionTokens | undefined,
  hub: FrameHub | undefined,
  reduced: () => boolean,
  visible: () => boolean,
): Ref<Record<string, number>> {
  const state = ref<Record<string, number>>({})
  if (!hub) return state
  let stop: (() => void) | undefined
  const play = () => {
    stop?.()
    stop = undefined
    const enter = motion()?.enter
    if (!enter || enter === 'none' || reduced()) {
      state.value = {}
      return
    }
    const duration = motion()?.duration ?? 600
    let elapsed = 0
    state.value = frame(enter, 0)
    stop = hub.add((delta) => {
      elapsed += delta
      const t = Math.min(1, elapsed / duration)
      state.value = t >= 1 ? {} : frame(enter, t)
      if (t >= 1) {
        stop?.()
        stop = undefined
      }
    })
  }
  watch(visible, (shown) => (shown ? play() : undefined), { immediate: true })
  onBeforeUnmount(() => stop?.())
  return state
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeOutBack = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

/** The entrance's properties at `t`, 0..1. */
export function frame(enter: NonNullable<MotionTokens['enter']>, t: number): Record<string, number> {
  switch (enter) {
    case 'rise':
      // uikit's translate Y points down: a positive value starts below.
      return { opacity: easeOut(t), transformTranslateY: 40 * (1 - easeOut(t)), transformScale: 0.94 + 0.06 * easeOut(t) }
    case 'unfold':
      return { opacity: Math.min(1, t * 3), transformScaleY: Math.max(0.02, easeOutBack(t)), transformScaleX: 0.9 + 0.1 * easeOut(t) }
    case 'glitch': {
      // Flickers on, jittering sideways, then settles.
      const on = t > 0.85 || Math.sin(t * 90) > -0.2 + t
      const jitter = t > 0.85 ? 0 : Math.sin(t * 173) * 14 * (1 - t)
      return { opacity: on ? 0.35 + 0.65 * t : 0.05, transformTranslateX: jitter }
    }
    default:
      return {}
  }
}
