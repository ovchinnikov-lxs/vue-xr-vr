import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const kit = vi.hoisted(() => ({
  addComponent: vi.fn(),
  addImports: vi.fn(),
  addPluginTemplate: vi.fn(),
  hasNuxtModule: vi.fn(() => false),
  warn: vi.fn(),
}))
vi.mock('@nuxt/kit', () => ({
  // The module's definition itself, so the test can call its setup.
  defineNuxtModule: (definition: unknown) => definition,
  addComponent: kit.addComponent,
  addImports: kit.addImports,
  addPluginTemplate: kit.addPluginTemplate,
  hasNuxtModule: kit.hasNuxtModule,
  useLogger: () => ({ warn: kit.warn }),
}))

const { default: xrModule } = await import('../src/module')
const { pluginCode, scanXrUiExports, withTresElements } = await import('../src/utils')

interface Definition {
  defaults: Record<string, unknown>
  setup(options: Record<string, unknown>, nuxt: unknown): Promise<void>
}
const definition = xrModule as unknown as Definition
const here = fileURLToPath(new URL('..', import.meta.url))
const fakeNuxt = (rootDir = here) => ({ options: { rootDir, modulesDir: [], vue: { compilerOptions: {} as { isCustomElement?: (tag: string) => boolean } } } })
const setup = async (options: Record<string, unknown> = {}, nuxt = fakeNuxt()) => {
  await definition.setup({ ...definition.defaults, ...options }, nuxt)
  return nuxt
}

beforeEach(() => vi.clearAllMocks())

describe('scanXrUiExports', () => {
  it('finds every component and composable vue-xr-ui exports', async () => {
    const source = readFileSync(fileURLToPath(new URL('../../vue-xr-ui/src/index.ts', import.meta.url)), 'utf8')
    const { components, composables } = scanXrUiExports(source)
    expect(components).toContain('XrScene')
    expect(components).toContain('XrButton')
    expect(components).toContain('XrListItem')
    expect(components).not.toContain('createXrUi')
    expect(composables).toContain('useXr')
    expect(composables).toContain('useXrFrame')
    // Exactly the components the entry exports at runtime.
    const lib = (await import('vue-xr-ui')) as Record<string, unknown>
    expect(components).toEqual(Object.keys(lib).filter((n) => /^Xr[A-Z]/.test(n)).sort())
    expect(composables).toEqual(Object.keys(lib).filter((n) => /^useXr/.test(n)).sort())
  })

  it('reads a bundled entry (export list with aliases) and skips types and star exports', () => {
    const code = [
      `const a = 1, b = 2, c = 3`,
      `export { a as XrButton, b as useXrFrame, c as darkTheme }`,
      `export const XrPanel = {}`,
      `export function useXrTheme() {}`,
      `export * from '@vue-xr-ui/tokens'`,
      `export { notAComponent, Xrlowercase }`,
    ].join('\n')
    expect(scanXrUiExports(code)).toEqual({ components: ['XrButton', 'XrPanel'], composables: ['useXrFrame', 'useXrTheme'] })
  })
})

describe('withTresElements', () => {
  it('marks TresJS elements as custom elements, not TresCanvas', () => {
    const is = withTresElements(undefined)
    expect(is('TresMesh')).toBe(true)
    expect(is('primitive')).toBe(true)
    expect(is('TresCanvas')).toBe(false)
    expect(is('XrPanel')).toBe(false)
  })

  it("keeps the app's own custom elements", () => {
    const is = withTresElements((tag) => tag.startsWith('my-') || undefined)
    expect(is('my-widget')).toBe(true)
    expect(is('TresGroup')).toBe(true)
    expect(is('div')).toBe(false)
  })
})

describe('pluginCode', () => {
  it('installs createXrUi with the chosen theme', () => {
    expect(pluginCode({ theme: 'dark' })).toContain('createXrUi({ theme: darkTheme })')
    expect(pluginCode({ theme: 'light' })).toContain(`import { createXrUi, lightTheme } from 'vue-xr-ui'`)
    expect(pluginCode({ theme: 'light' })).toContain('createXrUi({ theme: lightTheme })')
  })

  it('passes reducedMotion only when set', () => {
    expect(pluginCode({ theme: 'dark', reducedMotion: true })).toContain('reducedMotion: true')
    expect(pluginCode({ theme: 'dark', reducedMotion: false })).toContain('reducedMotion: false')
    expect(pluginCode({ theme: 'dark' })).not.toContain('reducedMotion')
  })
})

describe('module setup', () => {
  it('has the defaults the docs promise', () => {
    expect(definition.defaults).toEqual({ theme: 'dark', plugin: true, autoImports: true, tres: true })
  })

  it('installs the plugin, sets up TresJS and auto-imports components and composables', async () => {
    const nuxt = await setup({ theme: 'light' })
    const plugin = kit.addPluginTemplate.mock.calls[0]![0] as { mode?: string; getContents(): string }
    // The DOM buttons render on the server too, so the plugin is not client-only.
    expect(plugin.mode).toBeUndefined()
    expect(plugin.getContents()).toContain('lightTheme')

    expect(nuxt.options.vue.compilerOptions.isCustomElement?.('TresMesh')).toBe(true)
    const components = kit.addComponent.mock.calls.map((c) => c[0] as { name: string; filePath: string; mode?: string })
    expect(components).toContainEqual({ name: 'TresCanvas', export: 'TresCanvas', filePath: '@tresjs/core', mode: 'client' })
    const xr = components.filter((c) => c.filePath === 'vue-xr-ui')
    expect(xr.map((c) => c.name)).toContain('XrScene')
    // Inside TresCanvas, Nuxt's client-only wrapper would break the scene.
    expect(xr.every((c) => c.mode === undefined)).toBe(true)

    const imports = kit.addImports.mock.calls[0]![0] as { name: string; from: string }[]
    expect(imports).toContainEqual({ name: 'useXrFrame', from: 'vue-xr-ui' })
  })

  it('leaves TresJS to @tresjs/nuxt when it is installed', async () => {
    kit.hasNuxtModule.mockReturnValueOnce(true)
    const nuxt = await setup()
    expect(nuxt.options.vue.compilerOptions.isCustomElement).toBeUndefined()
    expect(kit.addComponent.mock.calls.some((c) => (c[0] as { name: string }).name === 'TresCanvas')).toBe(false)
  })

  it('can skip the plugin, TresJS and the auto-imports', async () => {
    const nuxt = await setup({ plugin: false, tres: false, autoImports: false })
    expect(kit.addPluginTemplate).not.toHaveBeenCalled()
    expect(kit.addComponent).not.toHaveBeenCalled()
    expect(kit.addImports).not.toHaveBeenCalled()
    expect(nuxt.options.vue.compilerOptions.isCustomElement).toBeUndefined()
  })

  it('warns instead of failing when the entry has no components', async () => {
    vi.doMock('node:fs/promises', () => ({ readFile: async () => 'export const nothing = 1' }))
    vi.resetModules()
    const { default: fresh } = await import('../src/module')
    await (fresh as unknown as Definition).setup({ ...definition.defaults, tres: false }, fakeNuxt())
    vi.doUnmock('node:fs/promises')
    expect(kit.warn).toHaveBeenCalledWith(expect.stringContaining('Found no Xr* components'))
    expect(kit.addImports).not.toHaveBeenCalled()
  })
})
