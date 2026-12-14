import { templateCompilerOptions } from '@tresjs/core'
import { findExports } from 'mlly'
import type { ModuleOptions } from './module'

export interface XrUiExports {
  components: string[]
  composables: string[]
}

const COMPONENT = /^Xr[A-Z]\w*$/
const COMPOSABLE = /^useXr[A-Z]?\w*$/

/**
 * The components and composables a vue-xr-ui entry exports. Read from the
 * installed package rather than listed here, so a component added to
 * vue-xr-ui is auto-imported without a new module release.
 */
export function scanXrUiExports(code: string): XrUiExports {
  const names = new Set<string>()
  for (const exp of findExports(code)) {
    if (exp.type === 'star') continue
    for (const name of exp.names ?? []) names.add(name)
    if (exp.name) names.add(exp.name)
  }
  const sorted = [...names].sort()
  return { components: sorted.filter((n) => COMPONENT.test(n)), composables: sorted.filter((n) => COMPOSABLE.test(n)) }
}

/** Chains an app's own `isCustomElement` with TresJS's (either may claim a tag). */
export function withTresElements(own: ((tag: string) => boolean | void) | undefined): (tag: string) => boolean {
  const tres = templateCompilerOptions.template.compilerOptions.isCustomElement
  return own ? (tag) => tres(tag) || own(tag) === true : tres
}

export function pluginCode(options: Pick<ModuleOptions, 'theme' | 'reducedMotion'>): string {
  const theme = options.theme === 'light' ? 'lightTheme' : 'darkTheme'
  const reducedMotion = options.reducedMotion == null ? '' : `, reducedMotion: ${options.reducedMotion ? 'true' : 'false'}`
  return [
    `import { createXrUi, ${theme} } from 'vue-xr-ui'`,
    `import { defineNuxtPlugin } from '#app'`,
    `export default defineNuxtPlugin({`,
    `  name: 'vue-xr-ui',`,
    `  setup(nuxtApp) {`,
    `    nuxtApp.vueApp.use(createXrUi({ theme: ${theme}${reducedMotion} }))`,
    `  },`,
    `})`,
    ``,
  ].join('\n')
}
