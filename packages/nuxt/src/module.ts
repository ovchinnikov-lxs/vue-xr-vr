import { readFile } from 'node:fs/promises'
import { addComponent, addImports, addPluginTemplate, defineNuxtModule, hasNuxtModule, useLogger } from '@nuxt/kit'
import { resolvePath } from 'mlly'
import type { NuxtModule } from 'nuxt/schema'
import { pluginCode, scanXrUiExports, withTresElements } from './utils'

export interface ModuleOptions {
  /**
   * The app-wide theme: `'dark'` or `'light'`. For a theme of your own, wrap
   * the scene in `<XrThemeProvider :theme>`, or set `plugin: false` and
   * install `createXrUi({ theme })` in a plugin of your own.
   * @default 'dark'
   */
  theme: 'dark' | 'light'
  /**
   * Keep motion to a minimum (see `useXrReducedMotion`). Left out, it
   * follows the user's `prefers-reduced-motion` setting.
   */
  reducedMotion?: boolean
  /**
   * Install the `createXrUi` plugin. Set `false` to install it yourself
   * (for a custom theme object).
   * @default true
   */
  plugin: boolean
  /**
   * Auto-import every `Xr*` component and `useXr*` composable.
   * @default true
   */
  autoImports: boolean
  /**
   * Set up TresJS: its template compiler options (`<TresMesh>` and friends
   * are custom elements) and an auto-imported `TresCanvas` that renders only
   * in the browser.
   * Skipped when `@tresjs/nuxt` is installed, which does the same.
   * @default true
   */
  tres: boolean
}

const module: NuxtModule<ModuleOptions> = defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@vue-xr-ui/nuxt',
    configKey: 'xrUi',
    compatibility: { nuxt: '>=4.0.0' },
  },
  defaults: {
    theme: 'dark',
    plugin: true,
    autoImports: true,
    tres: true,
  },
  async setup(options, nuxt) {
    const logger = useLogger('@vue-xr-ui/nuxt')

    // On the server too: the DOM buttons (XrEnterButton, XrExitButton) render
    // there and need the controller; it only touches WebXR in the browser.
    if (options.plugin) addPluginTemplate({ filename: 'vue-xr-ui.mjs', getContents: () => pluginCode(options) })

    if (options.tres && !hasNuxtModule('@tresjs/nuxt', nuxt)) {
      const compilerOptions = (nuxt.options.vue.compilerOptions ??= {})
      compilerOptions.isCustomElement = withTresElements(compilerOptions.isCustomElement)
      // WebGL and WebXR exist only in the browser: the server sends a
      // placeholder for the canvas and everything in it.
      addComponent({ name: 'TresCanvas', export: 'TresCanvas', filePath: '@tresjs/core', mode: 'client' })
    }

    if (!options.autoImports) return
    const entry = await resolvePath('vue-xr-ui', { url: [nuxt.options.rootDir, ...nuxt.options.modulesDir] })
    const { components, composables } = scanXrUiExports(await readFile(entry, 'utf8'))
    if (!components.length) {
      logger.warn(`Found no Xr* components in ${entry}; nothing auto-imported. Import them from 'vue-xr-ui' yourself.`)
      return
    }
    // Not `mode: 'client'`: Nuxt's client-only wrapper renders a <div>
    // placeholder and needs the Nuxt app, and inside TresCanvas the scene is
    // rendered by TresJS's own renderer and app. The scene components only run
    // inside the canvas, which is client-only already.
    for (const name of components) addComponent({ name, export: name, filePath: 'vue-xr-ui' })
    addImports(composables.map((name) => ({ name, from: 'vue-xr-ui' })))
  },
})

export default module
