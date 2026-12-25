import { defineConfig, devices, type Project } from '@playwright/test'
import { availableBrowsers, type BrowserName } from './e2e/browsers.ts'

// Run after `npm run build`. The update spec rebuilds dist/, so it runs last.
// RC_PORT (default 4173) lets two checkouts run the suite at the same time.
const PWA_URL = `http://localhost:${process.env.RC_PORT || '4173'}`

const DEVICE: Record<BrowserName, Project['use']> = {
  chromium: { ...devices['Desktop Chrome'] },
  firefox: { ...devices['Desktop Firefox'] },
  msedge: { ...devices['Desktop Edge'], channel: 'msedge' },
}

const browsers = availableBrowsers()

// Every available browser runs the offline, data and single-file checks.
const perBrowser: Project[] = browsers.flatMap((b) => [
  { name: `pwa-${b}`, testMatch: /(offline|data|dev-only|canonical-routes|town-challenge|pier-decision|town-restoration|town|explore-layout|landing|student-hub|field-scan|fieldscan-pipeline|diorama|webgl-fallback|labframe|classroom|exp3-journey|exp1-journey|exp2-journey|exp4-journey|exp5-journey|exp6-journey|teacher-core-gate|core-labs-acceptance|accessibility|c13-qa|fieldscan-checker|field-scan-camera|expedition|expedition-journey)\.spec\.ts/, use: { ...DEVICE[b], baseURL: PWA_URL } },
  { name: `single-${b}`, testMatch: /(single-file|expedition-journey-single|fieldscan-checker-single)\.spec\.ts/, use: DEVICE[b] },
])

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  webServer: { command: 'npm run preview', url: PWA_URL, reuseExistingServer: false },
  projects: [
    ...perBrowser,
    {
      name: 'pwa-update',
      testMatch: /update\.spec\.ts/,
      dependencies: browsers.map((b) => `pwa-${b}`),
      use: { ...DEVICE.chromium, baseURL: PWA_URL },
    },
  ],
})
