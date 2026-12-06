// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { darkTheme, lightTheme } from 'vue-xr-ui'

// design.ts reads the URL and storage once, on import.
async function load(search = '') {
  vi.resetModules()
  history.replaceState(null, '', `/${search}`)
  return import('../src/design')
}

describe('design', () => {
  afterEach(() => localStorage.clear())

  it('maps every option to a full theme', async () => {
    const { designOptions, themeOf } = await load()
    expect(themeOf('dark').name).toBe(darkTheme.name)
    expect(themeOf('light').name).toBe(lightTheme.name)
    const themes = designOptions.map((o) => themeOf(o.value))
    expect(new Set(themes.map((t) => t.name)).size).toBe(designOptions.length)
    for (const theme of themes) expect(theme.colors.primary).toBeTruthy()
  })

  it('starts dark, remembers the choice, and ?design= wins over it', async () => {
    let m = await load()
    expect(m.design.value).toBe('dark')
    m.design.value = 'riso'
    await nextTick()
    expect(localStorage.getItem('vue-xr-home:design')).toBe('riso')
    m = await load()
    expect(m.design.value).toBe('riso')
    m = await load('?design=holo')
    expect(m.design.value).toBe('holo')
    // Unknown values are ignored.
    m = await load('?design=neon')
    expect(m.design.value).toBe('riso')
    localStorage.setItem('vue-xr-home:design', 'neon')
    m = await load()
    expect(m.design.value).toBe('dark')
  })
})
