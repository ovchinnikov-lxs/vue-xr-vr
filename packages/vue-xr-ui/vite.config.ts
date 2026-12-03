import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import pkg from './package.json' with { type: 'json' }

// Library build: ES modules in dist/, every dependency stays external so the
// app's bundler dedupes vue, three and TresJS. Font JSON files become lazy
// chunks (one per weight), as in dev.
const external = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)]

/**
 * Library mode inlines every `new URL('./x', import.meta.url)` asset as a
 * data URL, which would put the font atlases back into the JS. Emit them as
 * files instead and keep a `new URL(..., import.meta.url)` in the output,
 * which the app's bundler (Vite, webpack 5, Rollup) resolves and copies.
 */
function emitUrlAssets(pattern: RegExp): Plugin {
  return {
    name: 'vue-xr-ui:emit-url-assets',
    enforce: 'pre',
    transform(code, id) {
      if (!pattern.test(id)) return
      // Same lines before and after, so the identity source map holds.
      const out = code.replace(/new URL\((['"])([^'"]+\.webp)\1, import\.meta\.url\)/g, (_, _q, file: string) => {
        const path = resolve(dirname(id), file)
        const ref = this.emitFile({ type: 'asset', fileName: `fonts/${path.split('/').pop()}`, source: readFileSync(path) })
        return `new URL(import.meta.ROLLUP_FILE_URL_${ref})`
      })
      return { code: out, map: null }
    },
  }
}

export default defineConfig({
  plugins: [emitUrlAssets(/runtime\/fonts\.ts$/)],
  // Asset URLs relative to the importing chunk (`new URL('…', import.meta.url)`), not to a site root.
  base: './',
  build: {
    lib: { entry: { index: 'src/index.ts', emulator: 'src/emulator.ts' }, formats: ['es'] },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    // Readable output: apps minify on their own, and stack traces stay useful.
    minify: false,
    rollupOptions: {
      external: (id) => external.some((dep) => id === dep || id.startsWith(`${dep}/`)),
      output: { chunkFileNames: 'chunks/[name]-[hash].js' },
    },
  },
})
