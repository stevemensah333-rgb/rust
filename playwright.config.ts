import { defineConfig, devices } from '@playwright/test'

// Run after `npm run build`. The update spec rebuilds dist/, so it runs last.
const PWA_URL = 'http://localhost:4173'

// Playwright's Firefox build won't start on the development Mac (macOS 27:
// "Could not find profile folder"), so the Firefox project is opt-in.
// Run it with E2E_FIREFOX=1 on a machine where Firefox launches.
const firefox = process.env.E2E_FIREFOX === '1'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  webServer: { command: 'npm run preview', url: PWA_URL, reuseExistingServer: false },
  projects: [
    {
      name: 'pwa',
      testMatch: /(offline|data)\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: PWA_URL },
    },
    {
      name: 'pwa-update',
      testMatch: /update\.spec\.ts/,
      dependencies: ['pwa'],
      use: { ...devices['Desktop Chrome'], baseURL: PWA_URL },
    },
    { name: 'single-chromium', testMatch: /single-file\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    ...(firefox
      ? [{ name: 'single-firefox', testMatch: /single-file\.spec\.ts/, use: { ...devices['Desktop Firefox'] } }]
      : []),
  ],
})
