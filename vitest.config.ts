import { defineConfig } from 'vitest/config'

// Unit tests for the packages (node environment, no WebGL). The emulated
// Quest 3 end-to-end tests live in apps/playground/e2e (Playwright).
export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/home-dashboard/test/**/*.test.ts', 'apps/playground/test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts'],
      reporter: ['text-summary', 'lcov', 'json-summary'],
      // A floor a little under today's numbers: a change that drops
      // coverage fails `pnpm test:coverage` (and CI) instead of passing quietly.
      thresholds: { statements: 95, branches: 90, functions: 94, lines: 96 },
    },
  },
})
