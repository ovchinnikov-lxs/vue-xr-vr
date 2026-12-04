import { ref, type Ref } from 'vue'
import { XR_REDUCED_MOTION } from '../runtime/context'
import { injectAppWide } from '../runtime/app-inject'

let fromMedia: Ref<boolean> | undefined

/** Follows the OS / browser setting `prefers-reduced-motion: reduce`. */
export function mediaReducedMotion(): Ref<boolean> {
  if (fromMedia) return fromMedia
  fromMedia = ref(false)
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    fromMedia.value = query.matches
    query.addEventListener?.('change', (e) => (fromMedia!.value = e.matches))
  }
  return fromMedia
}

/**
 * Whether to keep motion to a minimum: content that follows the head jumps
 * instead of gliding, and controls do not grow on hover. In VR, motion the
 * user did not cause is a common trigger of discomfort.
 *
 * Follows `prefers-reduced-motion` unless `createXrUi({ reducedMotion })`
 * sets it. Assign `.value` to switch at runtime (an in-app comfort setting).
 */
export function useXrReducedMotion(): Ref<boolean> {
  return injectAppWide(XR_REDUCED_MOTION) ?? mediaReducedMotion()
}
