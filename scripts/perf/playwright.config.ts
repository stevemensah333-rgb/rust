import { defineConfig, devices } from '@playwright/test'

// Separate from the e2e config on purpose: this is a measurement, not a test
// that gates CI. Run after `npm run build` with `npm run perf:shipyard` or
// `npm run perf:town`. PERF_PORT picks the preview port (default 4173); the
// config always starts its own preview so it never measures someone else's.
const PORT = Number(process.env.PERF_PORT ?? '4173')
const URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: '.',
  testMatch: /\.perf\.ts$/,
  outputDir: 'out/test-results',
  workers: 1,
  reporter: 'list',
  timeout: 240_000,
  // --bypass-lock lets this preview run beside another preview on a different port; --strictPort and
  // reuseExistingServer: false stop it measuring the wrong server.
  webServer: { command: `npm run preview -- --port ${PORT} --strictPort --bypass-lock`, url: URL, reuseExistingServer: false, cwd: '../..' },
  use: { ...devices['Desktop Chrome'], baseURL: URL, viewport: { width: 1366, height: 768 } },
})
