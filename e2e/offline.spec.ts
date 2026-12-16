import { expect, exploreCreatedAt, loadedFonts, test, waitForServiceWorker } from './helpers.ts'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { name: 'Teacher' })).toBeVisible()
})

test('the mission opens offline, from the cached lazy chunk', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/mission/shipyard')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(fresh.locator('[aria-live="polite"]')).toContainText('My new propeller is copper.')
})

test('data saves and survives a reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))
  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  // Same record, not a new one made at startup: the save really stuck.
  expect(await exploreCreatedAt(page)).toBe(saved)
})

test('uses the bundled fonts, even offline', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  const fonts = await loadedFonts(page)
  expect(fonts).toContain('Atkinson Hyperlegible 400')
  expect(fonts.some((f) => f.startsWith('Bricolage Grotesque'))).toBe(true)
  const heading = await page.getByRole('heading', { level: 1 }).evaluate((h) => getComputedStyle(h).fontFamily)
  expect(heading).toContain('Bricolage Grotesque')
})

test('a first visit never says a new version is ready, even when the page reopens while the app is still being saved', async ({ page }) => {
  // Firefox can show the just-installed service worker as "waiting" to a page that reopens mid-install.
  // Nothing older is running that page, so there is nothing to update.
  const prompt = page.getByText('A new version is ready. Reload to update.')
  const swState = () =>
    page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration()
      return JSON.stringify({ controlled: navigator.serviceWorker.controller !== null, installing: r?.installing?.state, waiting: r?.waiting?.state, active: r?.active?.state })
    })
  for (let i = 0; i < 4; i++) {
    await page.goto('about:blank')
    await page.goto('/#/')
    await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeAttached()
    await page.waitForTimeout(400)
    expect(await prompt.count(), `visit ${i + 1}: ${await swState()}`).toBe(0)
  }
  await waitForServiceWorker(page)
  await page.reload()
  await page.waitForTimeout(400)
  expect(await prompt.count(), `after install: ${await swState()}`).toBe(0)
})
