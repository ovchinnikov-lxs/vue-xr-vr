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

// Built-in effects, used by the presets in @vue-xr-ui/tokens.

/** Liquid aurora: slow flowing colour bands inside, an iridescent rim that shifts as you move. */
defineXrPanelEffect(
  'aurora',
  `
  vec3 w = vEffectWorld;
  float t = uTime * 0.25;
  float a = sin(w.x * 2.6 + t * 1.3 + sin(w.y * 3.1 - t * 1.7) * 1.4) * 0.5 + 0.5;
  float b = sin(w.y * 3.7 - t * 1.1 + cos(w.x * 2.2 + t * 0.8) * 1.2) * 0.5 + 0.5;
  vec3 aurora = mix(vec3(0.0, 0.55, 0.55), vec3(0.32, 0.16, 0.78), a);
  aurora = mix(aurora, vec3(0.78, 0.18, 0.52), b * b * 0.6);
  vec3 view = normalize(vEffectView);
  float shimmer = dot(view.xy, vec2(2.2, 1.6)) + (w.x + w.y) * 0.8 + uTime * 0.12;
  vec3 rim = xrHue(shimmer) * 0.9 + 0.25;
  // Dark enough under the colour for light text to stay readable.
  vec3 inside = mix(outgoingLight, outgoingLight * 0.7 + aurora * 0.38 * (0.55 + 0.45 * a * b), transition);
  outgoingLight = mix(rim, inside, transition);
  `,
)

/** Hologram: scanlines, a bright band sweeping down, a faint grid and edge glow, a slight flicker. */
defineXrPanelEffect(
  'holo',
  `
  vec3 w = vEffectWorld;
  vec2 size = data[3].zw;
  float scan = 0.82 + 0.18 * sin(w.y * 1100.0);
  float sweep = exp(-pow((fract(w.y * 0.9 - uTime * 0.22) - 0.5) * 18.0, 2.0));
  vec2 cell = abs(fract(w.xy * 50.0) - 0.5);
  float grid = step(0.47, max(cell.x, cell.y));
  vec2 px = vec2(min(vUv.x, 1.0 - vUv.x) * size.x, min(vUv.y, 1.0 - vUv.y) * size.y);
  float edge = exp(-min(px.x, px.y) * 0.12);
  float flicker = 0.94 + 0.06 * sin(uTime * 41.0) * sin(uTime * 17.0 + w.y * 3.0);
  vec3 cyan = vec3(0.25, 0.95, 1.0);
  outgoingLight = (outgoingLight * scan + cyan * (sweep * 0.22 + grid * 0.06 + edge * 0.35) * transition) * flicker;
  diffuseColor.a = min(1.0, diffuseColor.a * flicker + sweep * 0.15 * transition + edge * 0.25 * transition);
  `,
)

/** Riso paper: living paper grain and a faint halftone of the ink colour. */
defineXrPanelEffect(
  'grain',
  `
  vec3 w = vEffectWorld;
  float frame = floor(uTime * 10.0);
  float g = xrHash(floor(w.xy * 2600.0) + frame * 1.7);
  outgoingLight *= 0.9 + 0.16 * g;
  vec2 cell = fract(w.xy * 380.0) - 0.5;
  float dotMask = smoothstep(0.30, 0.24, length(cell));
  outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.86, 0.9, 1.0), dotMask * 0.35 * transition);
  `,
)

/** Segments: cuts a bar into blocks 14 dmm long, like a HUD meter. */
defineXrPanelEffect(
  'segments',
  `
  float along = vUv.x * data[3].z;
  if (fract(along / 14.0) > 0.72) diffuseColor.a = 0.0;
  `,
)
