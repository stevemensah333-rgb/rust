import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, exploreCreatedAt, loadedFonts, test } from './helpers.ts'
import { completeExp1 } from './labRun.ts'

const url = pathToFileURL(resolve('dist-single/rust-coast.html')).href

test('opens from file:// and every route renders', async ({ page }) => {
  for (const [hash, heading] of [
    ['', 'A coast under threat. A mystery to uncover.'],
    ['#/explore', 'Explore the town'],
    ['#/tasks', 'Tasks'],
    ['#/field-scan', 'Field Scan'],
    ['#/student', 'Notebook'],
    ['#/teacher', 'Teacher'],
    ['#/data', 'Your data'],
  ]) {
    await page.goto(url + hash)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  }
})

test('the landing hero still decodes from its inlined data: URL under file://', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('rust-coast:landing-view', '3d')
    // The 3D scene waits for an idle moment; never giving one keeps the still on screen to read.
    ;(window as Window & { requestIdleCallback?: unknown }).requestIdleCallback = () => 0
  })
  await page.goto(url)
  const poster = page.getByTestId('coast-poster').locator('img')
  const decoded = await poster.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    return { width: img.naturalWidth, src: img.currentSrc.slice(0, 22) }
  })
  expect(decoded.width).toBeGreaterThan(0)
  expect(decoded.src).toBe('data:image/webp;base64')
})

test('the optional shipyard challenge, a lazy chunk, opens from file:// and waits for its lab', async ({ page }) => {
  await page.goto(url + '#/challenge/shipyard-anode')
  await expect(page.getByRole('heading', { name: 'The shipyard challenge' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=challenge')
})

test('Experiment 1 plays from file://, and its result is still there after a reload', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(url + '#/experiment/corrosion-exposure')
  await expect(page.locator('[data-storage]')).not.toHaveAttribute('data-storage', 'pending')
  test.skip((await page.locator('[data-storage]').getAttribute('data-storage')) === 'unavailable', 'storage is blocked under file:// here')
  await completeExp1(page)
  await page.reload()
  await expect(page.getByText('Experiment 1 complete.')).toBeVisible()
  await page.goto(url + '#/explore')
  await expect(page.locator('main.th')).toHaveAttribute('data-town-pier', 'anode')
})

test('storage works or the warning shows', async ({ page }, testInfo) => {
  await page.goto(url)
  const root = page.locator('[data-storage]')
  await expect(root).not.toHaveAttribute('data-storage', 'pending')
  const state = await root.getAttribute('data-storage')
  testInfo.annotations.push({ type: 'file:// storage', description: String(state) })
  const warning = page.getByRole('alert')
  if (state === 'unavailable') await expect(warning).toBeVisible()
  else {
    expect(state).toBe('ok')
    await expect(warning).toHaveCount(0)
  }
})

test('registers no service worker', async ({ page }) => {
  await page.goto(url)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const count = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 0
    try {
      return (await navigator.serviceWorker.getRegistrations()).length
    } catch {
      return 0 // file:// pages may not be allowed to ask
    }
  })
  expect(count).toBe(0)
})

test('dist-single holds only rust-coast.html', () => {
  expect(readdirSync('dist-single')).toEqual(['rust-coast.html'])
})

test('shows the warning and disables backup when storage is blocked', async ({ page }) => {
  // Simulate a browser that refuses IndexedDB for file:// pages.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
  })
  await page.goto(url + '#/data')
  await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'unavailable')
  await expect(page.getByRole('alert')).toContainText("This browser can't save your progress")
  await expect(page.getByRole('button', { name: 'Back up my data' })).toBeDisabled()
  await expect(page.getByLabel('Restore from a file')).toBeDisabled()
  await expect(page.getByText('Backup and restore need saved data')).toBeVisible()
})

test('data saves and survives a reload, or the warning shows', async ({ page }, testInfo) => {
  await page.goto(url)
  const root = page.locator('[data-storage]')
  await expect(root).not.toHaveAttribute('data-storage', 'pending')
  const state = await root.getAttribute('data-storage')
  testInfo.annotations.push({ type: 'file:// storage', description: String(state) })
  if (state === 'unavailable') {
    // Allowed by the spec, as long as the student is told (checked in 'storage works or the warning shows').
    await expect(page.getByRole('alert')).toBeVisible()
    return
  }
  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))
  await page.reload()
  await expect(root).toHaveAttribute('data-storage', 'ok')
  expect(await exploreCreatedAt(page)).toBe(saved)
})

test('uses the bundled fonts from inside the file', async ({ page }) => {
  await page.goto(url)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const fonts = await loadedFonts(page)
  expect(fonts).toContain('Atkinson Hyperlegible 400')
  expect(fonts.some((f) => f.startsWith('Bricolage Grotesque'))).toBe(true)
})

test('all six games open from file:// without a server', async ({ page }) => {
  for (const id of ['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies']) {
    await page.goto(url + `#/experiment/${id}`)
    await expect(page.locator('.voyage-stage'), id).toHaveAttribute('data-status', 'ready', { timeout: 20_000 })
  }
})

test('manual Field Scan saves a field note from file:// (A15), or the warning shows', async ({ page }) => {
  await page.goto(url + '#/field-scan?task=field%3Avisible-corrosion')
  const root = page.locator('[data-storage]')
  await expect(root).not.toHaveAttribute('data-storage', 'pending')
  if ((await root.getAttribute('data-storage')) === 'unavailable') {
    await expect(page.getByRole('alert').first()).toBeVisible()
    return
  }
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByLabel('Describe it in your own words').fill('Rust on the bottom of a drain cover.')
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It counts for “Spot visible corrosion”/)).toBeVisible()
  await page.reload()
  await expect(page.locator('.fs-note-row')).toContainText('Rust on the bottom of a drain cover.')
})
