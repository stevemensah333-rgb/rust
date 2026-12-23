// Experimental Field Scan AI demo (owner decision, 23 Dec 2026; not a
// release). The first tests always run: the demo is off by default, and
// files that are not the allowlisted pack are refused with nothing stored.
// The real-pack journey needs the private demo pack, which is not in this
// repository (weights are not cleared for redistribution). Point
// FIELDSCAN_DEMO_PACK at a folder made by scripts/fieldscan/make-demo-pack.mjs
// to run it; without it those tests are skipped, honestly, not faked.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'

const PACK_DIR = process.env.FIELDSCAN_DEMO_PACK ?? ''
const havePack = PACK_DIR !== '' && existsSync(join(PACK_DIR, 'fieldscan_v1_weight_fp16.onnx'))
const ALLOWED_LINES = ['Possible corrosion — look for surface changes.', 'I can’t tell reliably from this image. Use your own observation.']

const panel = (page: Page) => page.locator('.data-demo')

async function optIn(page: Page) {
  await page.goto('/#/data')
  await expect(panel(page)).toHaveAttribute('data-demo-state', 'off')
  await page.getByLabel('Turn on the experimental AI demo on this device').check()
  await expect(panel(page)).toHaveAttribute('data-demo-state', 'no-files')
}

test('the experimental demo is off by default and says so; turning it on stores nothing by itself', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.getByRole('heading', { name: 'Experimental AI demo' })).toBeVisible()
  await expect(panel(page)).toContainText('only 2 of 32 photos')
  await expect(panel(page).locator('[data-demo-status]')).toHaveText('Off. Field Scan works fully without it.')
  await expect(panel(page).getByText('Add the demo files')).toHaveCount(0)
  await optIn(page)
  await expect(panel(page)).toContainText('13.2 MB is more than the 10 MB planned')
  // The choice is saved on this device (wait for the write before reloading).
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const req = indexedDB.open('rust-coast-fieldscan-demo')
            req.onsuccess = () => {
              const db = req.result
              if (!db.objectStoreNames.contains('meta')) return resolve(false)
              const g = db.transaction('meta').objectStore('meta').get('optIn')
              g.onsuccess = () => resolve(g.result !== undefined)
            }
          }),
      ),
    )
    .toBe(true)
  await page.reload()
  await expect(panel(page)).toHaveAttribute('data-demo-state', 'no-files')
  // With no files, Field Scan shows nothing extra under a photo.
  await page.goto('/#/field-scan')
  await page.getByLabel('I will add a photo too').check()
  await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.jpg')
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  await expect(page.locator('[data-demo-suggestion]')).toHaveCount(0)
})

test('files that are not the allowlisted pack are refused, and nothing is stored', async ({ page }) => {
  await optIn(page)
  const input = panel(page).locator('input[type=file]')
  // A file pretending to be the model by name only.
  await input.setInputFiles([{ name: 'fieldscan_v1_weight_fp16.onnx', mimeType: 'application/octet-stream', buffer: Buffer.from('not a model') }])
  await expect(panel(page).getByRole('status')).toContainText('“fieldscan_v1_weight_fp16.onnx” is not one of the demo files')
  await expect(panel(page)).toHaveAttribute('data-demo-state', 'no-files')
  // A wrong manifest.
  await input.setInputFiles([{ name: 'manifest.json', mimeType: 'application/json', buffer: Buffer.from('{"manifestVersion":1,"modelId":"other"}') }])
  await expect(panel(page).getByRole('status')).toContainText('does not match this version')
  await expect(panel(page)).toHaveAttribute('data-demo-state', 'no-files')
  const stored = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('rust-coast-fieldscan-demo')
        req.onsuccess = () => {
          const db = req.result
          if (!db.objectStoreNames.contains('files')) return resolve(0)
          const c = db.transaction('files').objectStore('files').count()
          c.onsuccess = () => resolve(c.result)
        }
      }),
  )
  expect(stored).toBe(0)
})

test.describe('with the private demo pack', () => {
  test.skip(!havePack, 'needs FIELDSCAN_DEMO_PACK (private weights are not in the repository)')

  const packFiles = () => readdirSync(PACK_DIR).map((n) => join(PACK_DIR, n))

  async function importPack(page: Page) {
    await optIn(page)
    await panel(page).locator('input[type=file]').setInputFiles(packFiles())
    await expect(panel(page).getByRole('status')).toHaveText('Demo files added and checked. They work offline.', { timeout: 30_000 })
    await expect(panel(page)).toHaveAttribute('data-demo-state', 'ready')
  }

  async function photo(page: Page) {
    await page.goto('/#/field-scan?task=field%3Avisible-corrosion')
    await page.getByLabel('I will add a photo too').check()
    await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
    await expect(page.locator('[data-demo-suggestion]')).toBeVisible()
  }

  const demo = (page: Page) => page.locator('[data-demo-suggestion]')

  test('import, metal check, a real local suggestion, nothing saved, offline reuse, damage and removal', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'real-pack journey measured on Chromium')
    test.setTimeout(120_000)
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await importPack(page)

    // Not metal (or unsure): the model does not run.
    await photo(page)
    await expect(demo(page)).toContainText('only 2 of 32 photos')
    await demo(page).getByLabel('No', { exact: true }).check()
    await demo(page).getByRole('button', { name: 'Ask for a suggestion' }).click()
    await expect(demo(page).locator('.fs-demo-result')).toHaveText('The suggestion only works for things you know are metal. Your own notes still count.')

    // Metal: one of the two allowed lines, never a score, clean or safe.
    await demo(page).getByLabel('Yes, it is metal').check()
    await expect(demo(page).locator('.fs-demo-result')).toHaveCount(0)
    await demo(page).getByRole('button', { name: 'Ask for a suggestion' }).click()
    const result = demo(page).locator('.fs-demo-result')
    await expect(result).toBeVisible({ timeout: 30_000 })
    expect(ALLOWED_LINES).toContain(await result.textContent())
    expect(['possible-corrosion', 'abstain']).toContain(await result.getAttribute('data-suggestion'))
    await expect(demo(page)).toContainText('You can disagree with the suggestion.')
    await expect(demo(page)).not.toContainText(/%|\d\.\d/)

    // The learner's own note is what is saved; the suggestion is not.
    await page.getByLabel('Describe it in your own words').fill('TEST: brown marks on a railing.')
    await page.getByLabel('I can see rust or other corrosion').check()
    await page.getByRole('button', { name: 'Save to notebook' }).click()
    await expect(page.getByText(/It counts for “Spot visible corrosion”/)).toBeVisible()
    const notes = await page.evaluate(async () => {
      const req = indexedDB.open('rust-coast')
      const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)))
      const rows: { key: string; value: unknown }[] = await new Promise((res) => {
        const all = db.transaction('meta').objectStore('meta').getAll()
        all.onsuccess = () => res(all.result)
      })
      db.close()
      return JSON.stringify(rows.filter((r) => r.key.startsWith('fieldObservation:')))
    })
    expect(notes).toContain('"photo":null')
    expect(notes).toContain('"classification":null')
    expect(notes).not.toMatch(/Possible corrosion|can’t tell|score|data:image|blob:/)
    await page.goto('/#/explore')
    await expect(page.locator('header.app-bar .shell-progress')).toContainText('0 of 6')

    // A backup never carries the pack.
    await page.goto('/#/data')
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up my data' }).click()])
    const backup = readFileSync((await download.path())!, 'utf8')
    expect(backup.length).toBeLessThan(200_000)
    expect(backup).not.toMatch(/fieldscan_v1|ort-wasm|onnx/)

    // Offline after the first visit: the pack and the engine chunk are local.
    await page.goto('/#/explore')
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
    })
    await context.setOffline(true)
    const off = await context.newPage()
    await photo(off)
    await demo(off).getByLabel('Yes, it is metal').check()
    await demo(off).getByRole('button', { name: 'Ask for a suggestion' }).click()
    await expect(demo(off).locator('.fs-demo-result')).toBeVisible({ timeout: 30_000 })
    expect(ALLOWED_LINES).toContain(await demo(off).locator('.fs-demo-result').textContent())
    await off.close()
    await context.setOffline(false)

    // A damaged stored file is refused; the demo does not run.
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open('rust-coast-fieldscan-demo')
          req.onsuccess = () => {
            const tx = req.result.transaction('files', 'readwrite')
            const store = tx.objectStore('files')
            const get = store.get('fieldscan_v1_weight_fp16.onnx')
            get.onsuccess = () => {
              const row = get.result as { data: ArrayBuffer }
              const bytes = new Uint8Array(row.data.slice(0))
              bytes[1000] = (bytes[1000]! + 1) % 256
              store.put({ ...row, data: bytes.buffer })
            }
            tx.oncomplete = () => resolve()
            tx.onerror = () => reject(tx.error)
          }
        }),
    )
    await photo(page)
    await demo(page).getByLabel('Yes, it is metal').check()
    await demo(page).getByRole('button', { name: 'Ask for a suggestion' }).click()
    await expect(demo(page).locator('.fs-demo-result')).toHaveText(/did not pass their check/, { timeout: 30_000 })
    // Manual notes still work.
    await page.getByLabel('Describe it in your own words').fill('TEST: still works by hand.')
    await page.getByLabel('I can see rust or other corrosion').check()
    await page.getByRole('button', { name: 'Save to notebook' }).click()
    await expect(page.getByText(/It counts for “Spot visible corrosion”/)).toBeVisible()

    // Remove: the files go, the demo block goes.
    await page.goto('/#/data')
    await panel(page).getByRole('button', { name: 'Remove the demo files' }).click()
    await expect(panel(page).getByRole('status')).toHaveText('Demo files removed.')
    await expect(panel(page)).toHaveAttribute('data-demo-state', 'no-files')
    await page.goto('/#/field-scan')
    await page.getByLabel('I will add a photo too').check()
    await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.png')
    await expect(page.locator('.fs-photo-frame img')).toBeVisible()
    await expect(page.locator('[data-demo-suggestion]')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test(`after a suggestion, Ama asks for the learner's own evidence and says it can be wrong; a new photo drops the answer`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'real-pack journey measured on Chromium')
    test.setTimeout(90_000)
    await importPack(page)
    await photo(page)
    await expect(demo(page).locator('.fs-ai-tag')).toHaveText('Experimental AI')
    await demo(page).getByLabel('Yes, it is metal').check()
    await demo(page).getByRole('button', { name: 'Ask for a suggestion' }).click()
    await expect(demo(page).locator('.fs-demo-result')).toBeVisible({ timeout: 30_000 })

    await demo(page).getByRole('button', { name: 'Ask Ama about this' }).click()
    await expect(page.locator('.ama-panel[data-rule="field-suggestion:1"]')).toContainText('look for yourself')
    await page.getByRole('button', { name: 'Another hint' }).click()
    await expect(page.getByText(/The suggestion can be wrong/)).toBeVisible()

    await demo(page).getByRole('button', { name: 'Describe what you see' }).click()
    await expect(page.getByLabel('Describe it in your own words')).toBeFocused()

    // A different photo: the old answer and Ama's line go at once.
    await page.locator('.fs-photo input[type=file]').setInputFiles('e2e/fixtures/fieldscan/scene-480x360.jpg')
    await expect(demo(page).locator('.fs-demo-result')).toHaveCount(0)
    await expect(page.getByText(/The suggestion can be wrong/)).toHaveCount(0)
    await expect(demo(page).getByLabel('Yes, it is metal')).not.toBeChecked()
  })

  test('clearing local data also removes the demo files and turns the demo off', async ({ page }) => {
    test.setTimeout(60_000)
    await importPack(page)
    await page.getByRole('button', { name: 'Clear local data' }).click()
    await expect(page.getByText(/and any experimental AI demo files/)).toBeVisible()
    await page.getByRole('button', { name: 'Clear all data' }).click()
    await expect(panel(page)).toHaveAttribute('data-demo-state', 'off')
  })
})
