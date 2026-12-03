import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { templateCompilerOptions } from '@tresjs/core'

// `pnpm dev`: http://localhost:5174 with the emulated Quest 3.
// `pnpm dev:https`: https://<your-ip>:5174 for a Quest on the same Wi-Fi.
export default defineConfig(({ mode }) => ({
  plugins: [vue({ ...templateCompilerOptions }), ...(mode === 'https' ? [basicSsl()] : [])],
  server: { port: 5174 },
}))
