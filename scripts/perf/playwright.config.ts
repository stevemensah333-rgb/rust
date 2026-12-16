import { defineConfig, devices } from '@playwright/test'

// Separate from the e2e config on purpose: this is a measurement, not a test
// that gates CI. Run after `npm run build` with `npm run perf:shipyard`.
const URL = 'http://localhost:4173'

export default defineConfig({
  testDir: '.',
  testMatch: /\.perf\.ts$/,
  outputDir: 'out/test-results',
  workers: 1,
  reporter: 'list',
  timeout: 240_000,
  webServer: { command: 'npm run preview', url: URL, reuseExistingServer: true, cwd: '../..' },
  use: { ...devices['Desktop Chrome'], baseURL: URL, viewport: { width: 1366, height: 768 } },
})
