// Consumer smoke test: what a user gets from npm, in a fresh app.
// 1. `pnpm pack` vue-xr-ui and @vue-xr-ui/tokens (exactly the published files).
// 2. Copy scripts/smoke-app to a temp dir, install the tarballs with npm
//    (no workspace, no hoisting tricks), type-check with vue-tsc, vite build.
// 3. Serve the build and open it in Chromium: no errors, the frame loop runs,
//    the panel and its font load.
// 4. The same for Nuxt: scripts/smoke-nuxt with @vue-xr-ui/nuxt packed too,
//    `nuxi typecheck` (auto-import types), `nuxi build`, server-render the
//    page (no three.js on the server) and open it: same checks, and the
//    module's theme option reached the app.
// Run after `pnpm build`. Env PW_CHROMIUM_PATH: a Chromium to use.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const work = mkdtempSync(join(tmpdir(), 'vue-xr-ui-smoke-'))
const run = (cmd, args, cwd) => {
  console.log(`$ ${cmd} ${args.join(' ')}`)
  execFileSync(cmd, args, { cwd, stdio: 'inherit' })
}

// 1. Pack
const packs = join(work, 'packs')
for (const pkg of ['packages/tokens', 'packages/vue-xr-ui', 'packages/nuxt']) run('pnpm', ['pack', '--pack-destination', packs], join(root, pkg))
// `vue-xr-ui-` must not match `vue-xr-ui-tokens-…` or `vue-xr-ui-nuxt-…`: the version follows the prefix.
const tarball = (prefix) => join(packs, readdirSync(packs).find((f) => f.startsWith(prefix) && /^\d/.test(f.slice(prefix.length))))

// 2. App
const app = join(work, 'app')
cpSync(join(root, 'scripts/smoke-app'), app, { recursive: true })
const lib = JSON.parse(readFileSync(join(root, 'packages/vue-xr-ui/package.json'), 'utf8'))
const playground = JSON.parse(readFileSync(join(root, 'apps/playground/package.json'), 'utf8'))
const dev = playground.devDependencies
writeFileSync(
  join(app, 'package.json'),
  JSON.stringify(
    {
      name: 'smoke-app',
      private: true,
      type: 'module',
      dependencies: {
        'vue-xr-ui': `file:${tarball('vue-xr-ui-')}`,
        '@vue-xr-ui/tokens': `file:${tarball('vue-xr-ui-tokens-')}`,
        vue: lib.devDependencies.vue,
        three: lib.devDependencies.three,
        '@tresjs/core': lib.devDependencies['@tresjs/core'],
      },
      devDependencies: {
        vite: dev.vite,
        '@vitejs/plugin-vue': dev['@vitejs/plugin-vue'],
        'vue-tsc': '^3.1.0',
        typescript: '~5.9.3',
        '@types/three': dev['@types/three'],
        '@types/webxr': dev['@types/webxr'],
      },
    },
    null,
    2,
  ),
)
run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], app)
run('npx', ['vue-tsc', '-p', 'tsconfig.json'], app)
run('npx', ['vite', 'build'], app)

// 3. Browser
const requireFromPlayground = createRequire(join(root, 'apps/playground/package.json'))
const { chromium } = requireFromPlayground('@playwright/test')

/**
 * Opens the page a started server serves in Chromium and checks the scene
 * runs. `extra(page)` runs once the server answers, before the page loads,
 * and `extra(page, smoke)` after the checks; a throw in either fails.
 * Returns false on any failure.
 */
async function checkInBrowser(label, port, server, extra = async () => {}) {
  let ok = true
  let browser
  try {
    browser = await chromium.launch({
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    // Chromium asks for /favicon.ico on its own; that 404 says nothing about the library.
    page.on('console', (m) => m.type() === 'error' && !m.location().url.endsWith('/favicon.ico') && errors.push(`${m.text()} (${m.location().url})`))
    page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`))
    // Wait for the server before the page loads, so a refused
    // connection is not counted as a page error.
    for (let i = 0; ; i++) {
      try {
        if ((await fetch(`http://localhost:${port}/`)).ok) break
      } catch {}
      if (i > 60) throw new Error(`server on port ${port} did not start`)
      await new Promise((r) => setTimeout(r, 500))
    }
    await extra(page)
    const font = page.waitForResponse((r) => /inter-\d00/.test(r.url()) && r.ok(), { timeout: 30_000 })
    await page.goto(`http://localhost:${port}/`)
    await font
    await page.waitForFunction(() => (window.__smoke?.frames ?? 0) > 30 && (window.__smoke?.objects ?? 0) > 5, null, { timeout: 30_000 })
    const button = await page.locator('.xr-enter-button').textContent()
    const smoke = await page.evaluate(() => window.__smoke)
    console.log(`[${label}] frames ${smoke.frames}, scene objects ${smoke.objects}, enter button "${button}"`)
    await extra(page, smoke)
    if (errors.length) {
      ok = false
      console.error(`[${label}] page errors:\n` + errors.join('\n'))
    }
  } catch (e) {
    ok = false
    console.error(`[${label}]`, e)
  } finally {
    await browser?.close()
    server.kill()
  }
  return ok
}

const vitePort = 4317
let failed = !(await checkInBrowser(
  'vite',
  vitePort,
  // vite itself, not through npx: killing npx would leave vite on the port.
  spawn('node', [join(app, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(vitePort), '--strictPort'], { cwd: app, stdio: 'ignore' }),
))

// 4. Nuxt
const nuxtApp = join(work, 'nuxt')
cpSync(join(root, 'scripts/smoke-nuxt'), nuxtApp, { recursive: true })
const nuxtPkg = JSON.parse(readFileSync(join(root, 'packages/nuxt/package.json'), 'utf8'))
writeFileSync(
  join(nuxtApp, 'package.json'),
  JSON.stringify(
    {
      name: 'smoke-nuxt',
      private: true,
      type: 'module',
      dependencies: {
        '@vue-xr-ui/nuxt': `file:${tarball('vue-xr-ui-nuxt-')}`,
        'vue-xr-ui': `file:${tarball('vue-xr-ui-')}`,
        '@vue-xr-ui/tokens': `file:${tarball('vue-xr-ui-tokens-')}`,
        nuxt: nuxtPkg.devDependencies.nuxt,
        vue: lib.devDependencies.vue,
        three: lib.devDependencies.three,
        '@tresjs/core': lib.devDependencies['@tresjs/core'],
      },
      devDependencies: {
        'vue-tsc': '^3.1.0',
        typescript: '~5.9.3',
        '@types/three': dev['@types/three'],
        '@types/webxr': dev['@types/webxr'],
      },
    },
    null,
    2,
  ),
)
run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], nuxtApp)
run('npx', ['nuxi', 'typecheck'], nuxtApp)
run('npx', ['nuxi', 'build'], nuxtApp)
const nuxtPort = 4318
const nuxtOk = await checkInBrowser(
  'nuxt',
  nuxtPort,
  spawn('node', ['.output/server/index.mjs'], { cwd: nuxtApp, stdio: 'ignore', env: { ...process.env, PORT: String(nuxtPort) } }),
  async (_page, smoke) => {
    if (!smoke) {
      // Before the page: the server renders the HTML without the scene.
      const html = await (await fetch(`http://localhost:${nuxtPort}/`)).text()
      if (!html.includes('server-rendered')) throw new Error('the server did not render the page')
      if (html.includes('<canvas')) throw new Error('the server rendered the scene; it must be client-only')
    } else if (smoke.theme !== 'light') throw new Error(`theme "${smoke.theme}", nuxt.config asked for "light"`)
  },
)
failed ||= !nuxtOk
console.log(failed ? 'Smoke test FAILED' : 'Smoke test passed')
process.exit(failed ? 1 : 0)
