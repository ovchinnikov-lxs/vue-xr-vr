import { afterEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { darkTheme, defineTheme } from '@vue-xr-ui/tokens'
import { useComponentStyle } from '../src/runtime/style'
import { useXrTheme } from '../src/composables/useXrTheme'

// Outside a component useXrTheme falls back to one shared theme ref; inject()
// warns there, which is expected here.
vi.spyOn(console, 'warn').mockImplementation(() => {})
const theme = useXrTheme()
afterEach(() => {
  theme.value = darkTheme
})

describe('useComponentStyle', () => {
  it('passes the props through when the theme has no styles for the component', () => {
    const props = { ui: { width: 10 }, parts: { track: { height: 4 } } }
    const styled = useComponentStyle('XrSlider', props)
    expect(styled.ui).toEqual({ width: 10 })
    expect(styled.parts).toEqual({ track: { height: 4 } })
  })

  it('merges the theme under the props, per part, one level deep', () => {
    theme.value = defineTheme(darkTheme, {
      name: 't',
      components: { XrSlider: { ui: { width: 1, gap: 2 }, parts: { track: { height: 8, borderWidth: 0 }, thumb: { width: 20 } } } },
    })
    const styled = useComponentStyle('XrSlider', { ui: { width: 10 }, parts: { track: { height: 4 } } })
    expect(styled.ui).toEqual({ width: 10, gap: 2 })
    expect(styled.parts).toEqual({ track: { height: 4, borderWidth: 0 }, thumb: { width: 20 } })
  })

  it('calls a function style with the props, and follows them and the theme', () => {
    const props = reactive({ variant: 'primary', ui: {} as Record<string, unknown> })
    theme.value = defineTheme(darkTheme, {
      name: 't',
      components: { XrButton: (p) => ({ ui: { borderWidth: p.variant === 'ghost' ? 0 : 3 } }) },
    })
    const styled = useComponentStyle('XrButton', props)
    expect(styled.ui).toEqual({ borderWidth: 3 })
    props.variant = 'ghost'
    expect(styled.ui).toEqual({ borderWidth: 0 })
    theme.value = darkTheme
    expect(styled.ui).toEqual({})
  })
})
