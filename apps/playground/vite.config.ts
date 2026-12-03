import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { templateCompilerOptions } from '@tresjs/core'

// `pnpm dev` serves http://localhost (the WebXR emulator is injected there).
// `pnpm dev:https` adds a self-signed certificate so a Quest on the same
// Wi-Fi can open https://<your-ip>:5173 (WebXR requires https off localhost).
// BASE_PATH: set it when the site is served from a sub-path (e.g. /repo/).
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH ?? '/',
  plugins: [vue({ ...templateCompilerOptions }), ...(mode === 'https' ? [basicSsl()] : [])],
  optimizeDeps: {
    // The library is served from source, and loads some of these lazily
    // (the emulator, icons, SVG helpers). If the dev server discovers one
    // mid-session it re-bundles and reloads the page, which kills a running
    // e2e test ("Execution context was destroyed", #60). Name them up front.
    include: [
      'vue',
      'three',
      'three/addons/loaders/SVGLoader.js',
      'three/addons/utils/BufferGeometryUtils.js',
      '@tresjs/core',
      '@pmndrs/uikit',
      '@pmndrs/xr',
      '@pmndrs/pointer-events',
      '@preact/signals-core',
      'iwer',
      '@iwer/devui',
      '@iwer/sem',
      'lucide',
    ],
  },
  // Transform the scenes and the e2e hook before the first request, so the
  // dependency scan has seen everything when the first test loads the page.
  server: { warmup: { clientFiles: ['./src/main.ts', './src/App.vue', './src/scenes/*.vue', './src/e2e/*.ts'] } },
}))
