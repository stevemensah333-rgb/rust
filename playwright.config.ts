import { defineConfig, devices, type Project } from '@playwright/test'
import { availableBrowsers, type BrowserName } from './e2e/browsers.ts'

// Run after `npm run build`. The update spec rebuilds dist/, so it runs last.
const PWA_URL = 'http://localhost:4173'

const DEVICE: Record<BrowserName, Project['use']> = {
  chromium: { ...devices['Desktop Chrome'] },
  firefox: { ...devices['Desktop Firefox'] },
  msedge: { ...devices['Desktop Edge'], channel: 'msedge' },
}

const browsers = availableBrowsers()

// Every available browser runs the offline, data and single-file checks.
const perBrowser: Project[] = browsers.flatMap((b) => [
  { name: `pwa-${b}`, testMatch: /(offline|data|dev-only|canonical-routes|town-challenge|town|landing|student-hub|field-scan|fieldscan-pipeline|diorama|webgl-fallback|labframe|classroom|exp3-journey|exp3-bay|exp4-market|exp5-studio|exp6-plating|ending|responsive|exp1-journey|exp2-journey|exp4-journey|exp5-journey|exp6-journey|teacher-core-gate|core-labs-acceptance|accessibility|c13-qa|fieldscan-demo|field-scan-camera)\.spec\.ts/, use: { ...DEVICE[b], baseURL: PWA_URL } },
  { name: `single-${b}`, testMatch: /single-file\.spec\.ts/, use: DEVICE[b] },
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
