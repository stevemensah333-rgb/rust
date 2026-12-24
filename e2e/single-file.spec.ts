import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, exploreCreatedAt, loadedFonts, test } from './helpers.ts'
import { completeExp1, savedChallengeAttempts } from './labRun.ts'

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

test('the optional pier decision opens from file:// and waits for its lab (V3.2 Task 7)', async ({ page }) => {
  await page.goto(url + '#/challenge/pier-protection')
  await expect(page.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the Rusting Pier lab' })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=challenge')
})

test('a pier decision is saved from file:// after completing Exp1 through the real lab', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(url + '#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.locator('[data-storage]')).not.toHaveAttribute('data-storage', 'pending')
  test.skip((await page.locator('[data-storage]').getAttribute('data-storage')) === 'unavailable', 'storage is blocked under file:// here')
  await completeExp1(page)
  await page.getByRole('link', { name: 'Try the pier decision' }).click()
  await expect(page.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await page.getByRole('radio', { name: /Clean the legs back to bare steel/ }).check()
  await page.getByRole('radio', { name: /keeps seawater and air off the steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="paint-coat"]')).toBeVisible()
  // Saved on the device: once the write lands, a reload brings the decision back.
  await expect.poll(() => savedChallengeAttempts(page, 'explore', 'pier-protection')).toBe(1)
  await page.reload()
  await expect(page.locator('[data-outcome="paint-coat"]')).toBeVisible()
  await expect(page.getByRole('radio', { name: /Clean the legs back to bare steel/ })).toBeChecked()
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

test('the fruit-juice lab runs from file:// (Exp3 trial evidence without a server)', async ({ page }) => {
  await page.goto(url + '#/experiment/fruit-juice-objective')
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  const fieldset = (legend: string) => page.locator('fieldset.labframe-var').filter({ hasText: legend })
  await fieldset('Sample strip').getByLabel(/magnesium/i).check()
  await page.getByLabel(/both meter clips attached/i).check()
  await fieldset('Lead arrangement').getByLabel(/guide setup/i).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: '1.8' }).first()).toBeVisible()
  await expect(page.locator('.labframe-feedback')).toContainText('Meter reading: +1.8 volts.')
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
