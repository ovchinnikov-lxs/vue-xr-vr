import { DoubleSide, MeshBasicMaterial, type WebGLProgramParametersWithUniforms } from 'three'

/**
 * Animated panel backgrounds: a fragment of GLSL run on every pixel of a
 * uikit panel (background and border), after uikit has drawn its rounded
 * corners, border and colour. A theme picks one by name through
 * `panelMaterialClass: '<name>'` in a component's `ui` or `parts`.
 *
 * The snippet can read and change:
 * - `outgoingLight` (vec3): the colour so far; `diffuseColor.a`: its opacity.
 * - `transition` (float): 1 on the background, 0 on the border.
 * - `vUv` (vec2): 0..1 across the panel; `data[3].zw`: its size in dmm.
 * - `vEffectWorld` (vec3): world position in metres, so patterns flow across
 *   neighbouring panels as one; `vEffectView` (vec3): view-space position.
 * - `uTime` (float): seconds, set by `<XrScene>` every frame (frozen with
 *   reduced motion).
 *
 * uikit instances panels of one material class together (one draw call per
 * effect for each root and depth level), and the GPU does the animating: no
 * per-frame work in JavaScript.
 */
export const effectTime = { value: 0 }
/** Small numbers keep float precision in the shader: count from page load. */
export const EFFECT_EPOCH = performance.now()

const effects = new Map<string, { front: typeof MeshBasicMaterial; both: typeof MeshBasicMaterial }>()

const VERTEX_HEAD = `#include <common>
  varying vec3 vEffectWorld;
  varying vec3 vEffectView;`
const VERTEX_TAIL = `#include <project_vertex>
  vEffectView = mvPosition.xyz;
  vEffectWorld = (inverse(viewMatrix) * mvPosition).xyz;`
const FRAGMENT_HEAD = `#include <common>
  uniform float uTime;
  varying vec3 vEffectWorld;
  varying vec3 vEffectView;
  vec3 xrHue(float h) { return 0.5 + 0.5 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
  float xrHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`

const hash = (text: string) => {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

/**
 * Registers a panel effect: `glsl` runs per pixel (see above). Returns the
 * material class; themes refer to it by `name`. Registering a name again
 * replaces it.
 *
 * ```ts
 * defineXrPanelEffect('pulse', 'outgoingLight *= 0.8 + 0.2 * sin(uTime * 3.0);')
 * // theme: components: { XrPanel: { ui: { panelMaterialClass: 'pulse' } } }
 * ```
 */
export function defineXrPanelEffect(name: string, glsl: string): typeof MeshBasicMaterial {
  // three.js caches programs by this key: include the code, so a redefined
  // effect (or a hot reload) compiles anew.
  const key = `vue-xr-ui-effect-${name}-${hash(glsl)}`
  class EffectMaterial extends MeshBasicMaterial {
    override onBeforeCompile(parameters: WebGLProgramParametersWithUniforms) {
      parameters.uniforms.uTime = effectTime
      parameters.vertexShader = parameters.vertexShader
        .replace('#include <common>', VERTEX_HEAD)
        .replace('#include <project_vertex>', VERTEX_TAIL)
      parameters.fragmentShader = parameters.fragmentShader
        .replace('#include <common>', FRAGMENT_HEAD)
        .replace('#include <opaque_fragment>', `{\n${glsl}\n}\n#include <opaque_fragment>`)
    }
    override customProgramCacheKey() {
      return key
    }
  }
  /** The same, seen from behind too: for a root's plate, like DoubleSidedPanelMaterial (node.ts). */
  class DoubleSidedEffectMaterial extends EffectMaterial {}
  Object.defineProperty(DoubleSidedEffectMaterial.prototype, 'side', { get: () => DoubleSide, set: () => {}, configurable: true })
  effects.set(name, { front: EffectMaterial, both: DoubleSidedEffectMaterial })
  return EffectMaterial
}

/**
 * The material class registered as `name`, if any. `doubleSided` for the
 * plate of a layout root (or a window's body), which shows from behind;
 * inner panels stay front-only so nothing shows through mirrored.
 */
export function panelEffect(name: unknown, doubleSided = false): typeof MeshBasicMaterial | undefined {
  const entry = typeof name === 'string' ? effects.get(name) : undefined
  return entry && (doubleSided ? entry.both : entry.front)
}

/** Swaps an effect name in `panelMaterialClass` for its material class, for uikit. */
export function resolveEffects<T extends Record<string, unknown>>(properties: T, doubleSided = false): T {
  const effect = panelEffect(properties.panelMaterialClass, doubleSided)
  return effect ? { ...properties, panelMaterialClass: effect } : properties
}
