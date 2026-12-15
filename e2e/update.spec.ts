import { execSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { waitForServiceWorker } from './helpers.ts'

test('shows the update prompt after a new build', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await waitForServiceWorker(page)
  await expect(page.getByText('A new version is ready. Reload to update.')).toHaveCount(0)

  // Rebuild the PWA in place with a new build ID; the preview server serves the new files.
  execSync('npx vite build', { env: { ...process.env, BUILD_ID: `e2e-${Date.now()}` }, stdio: 'ignore' })

  await page.reload()
  const prompt = page.getByText('A new version is ready. Reload to update.')
  await expect(prompt).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(prompt).toHaveCount(0, { timeout: 30_000 })
})
