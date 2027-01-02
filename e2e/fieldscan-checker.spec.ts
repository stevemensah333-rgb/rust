// Field Scan rust checker (owner decisions, 25 Dec 2026): a restricted
// preview until the owner approves it. These run the real committed package
// (public/fieldscan/refit-robust-dev-20261225/) through the real app: the
// download, hash checks, the separate store, the Web Worker and ONNX Runtime
// Web. Photos are the committed procedural fixtures; the check proves the
// path works, not that the model is right.
import { readFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import type { BrowserContext, Page } from '@playwright/test'
import { expect, test, waitForServiceWorker } from './helpers.ts'

const OUTCOMES = ['Possible corrosion detected', 'No obvious corrosion detected. Try another photo.', 'We couldn’t check this photo. Try another one.']
const LABS = ['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies']
const JPG = 'e2e/fixtures/fieldscan/scene-480x360.jpg'
const PNG = 'e2e/fixtures/fieldscan/scene-480x360.png'
const EXIF = 'e2e/fixtures/fieldscan/scene-exif6.jpg'

const checker = (page: Page) => page.locator('[data-rust-checker]')
const panel = (page: Page) => page.locator('[data-checker-state]')

/** A valid PNG of a flat colour, built here (no file on disk). */
function flatPng(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x80)])
  const raw = Buffer.concat(Array.from({ length: height }, () => row))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

function watchPackRequests(context: BrowserContext): string[] {
  const seen: string[] = []
  context.on('request', (r) => {
    if (/\/fieldscan\//.test(new URL(r.url()).pathname)) seen.push(r.url())
  })
  return seen
}

async function previewStored(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const req = indexedDB.open('rust-coast-fieldscan-demo')
        req.onsuccess = () => {
          const db = req.result
          if (!db.objectStoreNames.contains('meta')) return resolve(false)
          const g = db.transaction('meta').objectStore('meta').get('preview')
          g.onsuccess = () => resolve(g.result !== undefined)
          g.onerror = () => resolve(false)
        }
        req.onerror = () => resolve(false)
      }),
  )
}

const SWITCH = 'Use the rust checker on this device (preview)'
const topSwitch = (page: Page) => page.locator('[data-rust-checker-switch]')

/** The preview switch near the top of Field Scan: the only place to turn it on. */
async function turnOnPreview(page: Page) {
  // The same address photo() opens, so the chosen task stays in place.
  await page.goto('/#/field-scan?task=field%3Avisible-corrosion')
  await expect(topSwitch(page).getByLabel(SWITCH)).not.toBeChecked()
  await topSwitch(page).getByLabel(SWITCH).check()
  await expect(topSwitch(page)).toHaveAttribute('data-on', 'true')
  await expect.poll(() => previewStored(page)).toBe(true)
}

test('the switch is drawn with the page, so the photo choice below it never jumps when the saved setting loads', async ({ page }) => {
  // Note whether the switch was already there the first time the source choices appeared.
  await page.addInitScript(() => {
    const w = window as unknown as { __switchWithChoices?: boolean }
    new MutationObserver((_, obs) => {
      if (!document.querySelector('.fs-choice[data-source]')) return
      w.__switchWithChoices = !!document.querySelector('[data-rust-checker-switch]')
      obs.disconnect()
    }).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/#/field-scan?task=field%3Avisible-corrosion')
  await expect(page.getByLabel('I will add a photo too')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __switchWithChoices?: boolean }).__switchWithChoices)).toBe(true)
  // Once the saved setting is read the box can be used, and it starts off.
  await expect(topSwitch(page).getByLabel(SWITCH)).toBeEnabled()
  await expect(topSwitch(page).getByLabel(SWITCH)).not.toBeChecked()
})

async function photo(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer } = JPG) {
  await page.goto('/#/field-scan?task=field%3Avisible-corrosion')
  await page.getByLabel('I will add a photo too').check()
  await page.locator('.fs-photo input[type=file]').setInputFiles(file)
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
}

async function install(page: Page) {
  await turnOnPreview(page)
  await photo(page)
  await checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' }).click()
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible({ timeout: 60_000 })
}

async function checkAndRead(page: Page): Promise<string> {
  await checker(page).getByRole('button', { name: 'Check this photo' }).click()
  const result = checker(page).locator('.fs-demo-result')
  await expect(result).toBeVisible({ timeout: 60_000 })
  return (await result.textContent()) ?? ''
}

test('nothing under /fieldscan/ is requested on the landing page, town, labs or Field Scan before the Download tap', async ({ page, context }) => {
  const seen = watchPackRequests(context)
  await page.goto('/')
  await waitForServiceWorker(page)
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  for (const lab of LABS) {
    await page.goto(`/#/experiment/${lab}`)
    await expect(page.locator('main')).toBeVisible()
  }
  await turnOnPreview(page)
  await photo(page)
  await expect(checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(seen).toEqual([])
  await checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' }).click()
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible({ timeout: 60_000 })
  // Only the allowlisted files, from this origin's versioned folder.
  const paths = [...new Set(seen.map((u) => new URL(u).pathname))].sort()
  expect(paths).toEqual(
    ['licences/ONNX_Runtime_LICENSE.txt', 'licences/ONNX_Runtime_ThirdPartyNotices.txt', 'licences/runtime_package_metadata.json', 'model.onnx', 'model_manifest.json', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort.js']
      .map((p) => `/fieldscan/refit-robust-dev-20261225/${p}`)
      .sort(),
  )
})

test('preview off: Your data has no switch; Field Scan shows the switch at the top, with no checker and no download', async ({ page, context }) => {
  const seen = watchPackRequests(context)
  await page.goto('/#/data')
  await expect(panel(page)).toHaveAttribute('data-checker-state', 'off')
  await expect(panel(page).locator('[data-checker-status]')).toHaveText('Off. Turn it on in Field Scan. Field Scan works fully without it.')
  await expect(panel(page).getByRole('checkbox')).toHaveCount(0)
  await expect(panel(page).getByRole('button', { name: 'Remove the rust checker' })).toHaveCount(0)
  // The switch is there as soon as Field Scan opens, before any photo.
  await page.goto('/#/field-scan')
  await expect(topSwitch(page).getByLabel(SWITCH)).not.toBeChecked()
  await photo(page)
  await expect(checker(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Download the rust checker|Check this photo/ })).toHaveCount(0)
  await expect(page.getByText(/Possible corrosion/i)).toHaveCount(0)
  expect(seen).toEqual([])
})

test('the Field Scan switch turns the preview on and off on this device, and downloads nothing by itself', async ({ page, context }) => {
  const seen = watchPackRequests(context)
  await photo(page)
  await topSwitch(page).getByLabel(SWITCH).check()
  // The checker appears under the photo straight away.
  await expect(checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' })).toBeVisible()
  await expect.poll(() => previewStored(page)).toBe(true)
  await page.waitForTimeout(500)
  expect(seen).toEqual([])
  // Your data shows the same choice.
  await page.goto('/#/data')
  await expect(panel(page)).toHaveAttribute('data-checker-state', 'not-downloaded')
  // Turning it off hides the checker again at once.
  await photo(page)
  await expect(checker(page)).toBeVisible()
  await topSwitch(page).getByLabel(SWITCH).uncheck()
  await expect(checker(page)).toHaveCount(0)
  await expect.poll(() => previewStored(page)).toBe(false)
  expect(seen).toEqual([])
})

test('preview on: download with progress, cancel, retry after a failure, installed; works after reload and offline; nothing saved; remove', async ({ page, context }) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await turnOnPreview(page)
  await photo(page)
  await expect(checker(page).locator('.fs-ai-tag')).toHaveText('Preview')

  // Hold the WASM so the download is caught half way: progress shows, Cancel works.
  let release: () => void = () => undefined
  const held = new Promise<void>((r) => (release = r))
  await page.route('**/fieldscan/**/ort-wasm-simd-threaded.wasm', async (route) => {
    await held
    await route.abort().catch(() => undefined)
  })
  await checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' }).click()
  await expect(checker(page).locator('[data-checker-downloading] progress')).toBeVisible()
  await expect(checker(page).locator('[data-checker-downloading] label')).toContainText(/Downloading: [\d.]+ MB of 13\.5 MB/)
  await expect(checker(page).getByRole('button', { name: 'Cancel' })).toBeFocused()
  await checker(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(checker(page).locator('[data-checker-problem]')).toHaveText('Download cancelled. Nothing was kept.')
  release()
  await page.unroute('**/fieldscan/**/ort-wasm-simd-threaded.wasm')

  // A failed file: a plain message and Try again.
  await page.route('**/fieldscan/**/model.onnx', (route) => route.fulfill({ status: 500, body: 'server error' }))
  await checker(page).getByRole('button', { name: 'Try again' }).click()
  await expect(checker(page).locator('[data-checker-problem]')).toHaveText('The download did not work. Check your connection and try again.', { timeout: 60_000 })
  await page.unroute('**/fieldscan/**/model.onnx')

  // Retry: installed.
  await checker(page).getByRole('button', { name: 'Try again' }).click()
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible({ timeout: 60_000 })
  await expect(checker(page).getByRole('button', { name: 'Check this photo' })).toBeFocused()
  await expect(checker(page).locator('p.sr-only[role=status]')).toContainText('Installed')

  // A real check: one of three lines, no number.
  const first = await checkAndRead(page)
  expect(OUTCOMES).toContain(first)
  await expect(checker(page).locator('.fs-demo-answer')).not.toContainText(/\d/)

  // The learner's own note is what is saved; the result is not.
  await page.getByLabel('Describe it in your own words').fill('TEST: brown marks on a railing.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It counts for “Spot visible corrosion”/)).toBeVisible()
  const stored = await page.evaluate(async () => {
    const req = indexedDB.open('rust-coast')
    const db: IDBDatabase = await new Promise((res) => (req.onsuccess = () => res(req.result)))
    const rows: unknown[] = await new Promise((res) => {
      const all = db.transaction('meta').objectStore('meta').getAll()
      all.onsuccess = () => res(all.result)
    })
    db.close()
    const local = Object.keys(localStorage).map((k) => `${k}=${localStorage.getItem(k)}`)
    return { meta: JSON.stringify(rows), local: JSON.stringify(local) }
  })
  expect(stored.meta).toContain('"photo":null')
  expect(stored.meta).toContain('"classification":null')
  for (const text of [stored.meta, stored.local]) expect(text).not.toMatch(/data:image|blob:|Possible corrosion|No obvious corrosion|couldn’t check|corrosion_score|fieldscan/)
  await page.goto('/#/explore')
  await expect(page.locator('header.app-bar .shell-progress')).toContainText('0 of 6')
  await page.goto('/#/data')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up my data' }).click()])
  const backup = readFileSync((await download.path())!, 'utf8')
  expect(backup.length).toBeLessThan(200_000)
  expect(backup).not.toMatch(/data:image|blob:|Possible corrosion|No obvious corrosion|refit-robust|fieldscan|onnx|ort-wasm/)
  await expect(panel(page)).toHaveAttribute('data-checker-state', 'ready')

  // Reload: still installed.
  await page.reload()
  await photo(page)
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible()

  // Offline after the first visit: the app shell from the service worker, the checker from its own store.
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.reload()
  await photo(page, PNG)
  expect(OUTCOMES).toContain(await checkAndRead(page))
  await context.setOffline(false)

  // Remove: the files go; the Download button is back.
  await checker(page).getByRole('button', { name: 'Remove the rust checker' }).click()
  await expect(checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' })).toBeVisible()
  await expect(checker(page).getByRole('button', { name: 'Check this photo' })).toHaveCount(0)
  await page.goto('/#/data')
  await expect(panel(page)).toHaveAttribute('data-checker-state', 'not-downloaded')
  expect(errors).toEqual([])
})

test('a photo it cannot check says so; a damaged store is caught; repeated checks keep working', async ({ page }) => {
  test.setTimeout(120_000)
  await install(page)
  // A valid but tiny picture: shown, but too small to check.
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: flatPng(20, 20) })
  await expect(checker(page).locator('.fs-demo-result')).toHaveCount(0)
  expect(await checkAndRead(page)).toBe('We couldn’t check this photo. Try another one.')
  await expect(checker(page).getByRole('button', { name: 'Describe what you see' })).toHaveCount(0)
  // A corrupt file never reaches the checker: the photo step refuses it.
  const broken = readFileSync(PNG)
  broken.fill(0, 40, 4000)
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: broken })
  await expect(page.locator('[data-photo-problem]')).toBeVisible()
  // Repeated checks on good photos.
  for (const file of [JPG, EXIF, PNG]) {
    await page.locator('.fs-photo input[type=file]').setInputFiles(file)
    await expect(checker(page).locator('.fs-demo-result')).toHaveCount(0)
    expect(OUTCOMES.slice(0, 2)).toContain(await checkAndRead(page))
    expect(OUTCOMES.slice(0, 2)).toContain(await checkAndRead(page))
  }
  // Ama follows a result and asks for the learner's own evidence.
  await checker(page).getByRole('button', { name: 'Ask Ama about this' }).click()
  await expect(page.locator('.ama-panel[data-rule="field-suggestion:1"]')).toContainText('look for yourself')
  await checker(page).getByRole('button', { name: 'Describe what you see' }).click()
  await expect(page.getByLabel('Describe it in your own words')).toBeFocused()

  // Damage a stored file: refused, marked, offered again.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('rust-coast-fieldscan-demo')
        req.onsuccess = () => {
          const tx = req.result.transaction('files', 'readwrite')
          const store = tx.objectStore('files')
          const get = store.get('model.onnx')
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
  await page.reload()
  await photo(page)
  await checker(page).getByRole('button', { name: 'Check this photo' }).click()
  await expect(checker(page).locator('[data-checker-outcome="error"]')).toHaveText(/did not pass their check/, { timeout: 60_000 })
  await expect(checker(page).getByRole('button', { name: 'Download it again' })).toBeVisible()
  await checker(page).getByRole('button', { name: 'Download it again' }).click()
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible({ timeout: 60_000 })
  expect(OUTCOMES.slice(0, 2)).toContain(await checkAndRead(page))
})

test('camera refused: the plain message, then choosing a photo still offers the checker', async ({ page }) => {
  await page.addInitScript(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
  })
  await turnOnPreview(page)
  await page.goto('/#/field-scan')
  await page.getByLabel('I will add a photo too').check()
  await page.getByRole('button', { name: 'Take a photo' }).click()
  await expect(page.getByRole('alert')).toHaveText('The camera was not allowed. You can choose a photo instead, or just describe what you see.')
  await page.locator('.fs-photo input[type=file]').setInputFiles(JPG)
  await expect(checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' })).toBeVisible()
  await page.getByLabel('Describe it in your own words').fill('TEST: flaky orange patch on a gate.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.locator('.fs-note-row')).toHaveCount(1)
})

test('no axe violations and no sideways scroll at 390, 768 and 1366 wide, with reduced motion', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // `region` limits the sideways-scroll check to one element. Your data uses
  // it because the app bar itself overflows at 768 px on Your data and Tasks
  // (a shell issue on main, not part of this feature; docs/fieldscan-release.md §9).
  const scan = async (label: string, region?: string) => {
    for (const [w, h] of [
      [390, 844],
      [768, 1024],
      [1366, 768],
    ] as const) {
      await page.setViewportSize({ width: w, height: h })
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(r.violations.map((v) => `${label} @${w}: ${v.id}`)).toEqual([])
      const over = await page.evaluate((sel) => {
        const W = document.documentElement.clientWidth
        if (!sel) return document.documentElement.scrollWidth - W
        const el = document.querySelector(sel)!
        return Math.max(el.scrollWidth - el.clientWidth, Math.round(el.getBoundingClientRect().right) - W)
      }, region)
      expect(over, `${label} @${w}: sideways overflow`).toBeLessThanOrEqual(1)
    }
  }
  await photo(page)
  await scan('Field Scan, preview off')
  await turnOnPreview(page)
  await scan('Field Scan, switch on')
  await page.goto('/#/data')
  await scan('Your data, preview on', '[data-checker-state]')
  await page.locator('[data-checker-state] summary').click()
  await scan('Your data, sources open', '[data-checker-state]')
  await photo(page)
  await scan('not downloaded')
  await checker(page).getByRole('button', { name: 'Download the rust checker (13.5 MB)' }).click()
  await expect(checker(page).locator('[data-checker-installed]')).toBeVisible({ timeout: 60_000 })
  await checkAndRead(page)
  await scan('installed with a result')
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'tiny.png', mimeType: 'image/png', buffer: flatPng(20, 20) })
  await checkAndRead(page)
  await scan('could not check')
})
