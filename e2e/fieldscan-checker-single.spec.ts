// The portable single file from file://: the rust checker cannot be
// downloaded there. With the preview on, Field Scan says so plainly, offers
// no download, and the manual note still saves.
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from './helpers.ts'

const url = pathToFileURL(resolve('dist-single/rust-coast.html')).href

test('dist-single holds only the one HTML file, with no rust checker package', () => {
  expect(readdirSync('dist-single')).toEqual(['rust-coast.html'])
})

test('from file://: the checker is unavailable with a plain message, and a manual note still saves', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto(`${url}#/data`)
  await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
  await page.getByLabel('Turn on the rust checker preview on this device').check()
  await expect(page.locator('[data-checker-state]')).toHaveAttribute('data-checker-state', 'not-downloaded')
  await page.waitForTimeout(300)
  await page.goto(`${url}#/field-scan`)
  await page.getByLabel('I will add a photo too').check()
  await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.jpg')
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  await expect(page.locator('[data-checker-file-unavailable]')).toHaveText(
    'The rust checker cannot be downloaded in this offline file. Open Rust Coast from its website to use it. You can still describe what you see.',
  )
  await expect(page.getByRole('button', { name: /Download the rust checker/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Check this photo' })).toHaveCount(0)
  await page.getByLabel('Describe it in your own words').fill('TEST: orange flakes on a bolt.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.locator('.fs-note-row')).toHaveCount(1)
  expect(requests.filter((u) => /fieldscan\/|\.onnx|\.wasm/.test(u))).toEqual([])
})
