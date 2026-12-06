import { ref, watch } from 'vue'
import { darkTheme, lightTheme, type ThemeTokens } from 'vue-xr-ui'
// The playground's example design languages: sample code, not part of the
// library. The demo reuses them to show that a theme restyles every panel.
import { designs } from '../../playground/src/designs'

export type Design = 'dark' | 'light' | 'aurora' | 'holo' | 'riso'

export const designOptions: { label: string; value: Design; description: string }[] = [
  { label: 'Dark', value: 'dark', description: 'Built-in default' },
  { label: 'Light', value: 'light', description: 'Built-in, for bright rooms' },
  { label: 'Liquid Aurora', value: 'aurora', description: 'Flowing light, rippling glow' },
  { label: 'Holo HUD', value: 'holo', description: 'Scanlines, brackets, glitch' },
  { label: 'Riso Print', value: 'riso', description: 'Paper grain, offset inks' },
]

export const themeOf = (design: Design): ThemeTokens => (design === 'dark' ? darkTheme : design === 'light' ? lightTheme : designs[design])

const KEY = 'vue-xr-home:design'
const isDesign = (value: unknown): value is Design => designOptions.some((o) => o.value === value)

/** `?design=holo` wins, then the last choice on this device, then dark. */
function initial(): Design {
  const fromUrl = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('design')
  if (isDesign(fromUrl)) return fromUrl
  try {
    const saved = localStorage.getItem(KEY)
    if (isDesign(saved)) return saved
  } catch {
    // No storage (private mode): start dark.
  }
  return 'dark'
}

/** The chosen design, kept across visits. */
export const design = ref<Design>(initial())
watch(design, (value) => {
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Not kept: fine.
  }
})
