import { expect, exploreCreatedAt, loadedFonts, test, waitForServiceWorker } from './helpers.ts'
import { completeExp1 } from './labRun.ts'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
})

test('the town hub works offline: six pins, the illustrated map and a lab link', async ({ page, context }) => {
  await page.goto('/#/explore')
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.getByTestId('town-map')).toBeVisible()
  await page.locator('main .th-pin[data-location="restoration-studio"]').click()
  await page.locator('.th-selected').getByRole('link', { name: 'Start investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 5: Quick Silver' })).toBeVisible()
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Teacher' })).toBeVisible()
})

test('the optional shipyard challenge opens offline, from the cached lazy chunk', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/challenge/shipyard-anode')
  await expect(fresh.getByRole('heading', { name: 'The shipyard challenge' })).toBeVisible()
  // A fresh learner has not completed Exp3: the decision waits, with the lab one link away.
  await expect(fresh.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
  await expect(fresh.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=challenge')
})

test('Field Scan opens offline from its cached lazy chunk and saves a field note (A15)', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/field-scan?task=field%3Aprotective-coating')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await fresh.getByLabel('I cannot go out: use a curated example').check()
  await fresh.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(fresh.getByText(/It counts for “Find a protective coating”/)).toBeVisible()
})

test('data saves and survives a reload', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))
  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  // Same record, not a new one made at startup: the save really stuck.
  expect(await exploreCreatedAt(page)).toBe(saved)
})

test('all six games open offline, and Experiment 1 can be played to harbour offline', async ({ page, context }) => {
  test.setTimeout(150_000)
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  for (const id of ['mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies', 'corrosion-exposure']) {
    await fresh.goto(`/#/experiment/${id}`)
    await expect(fresh.locator('.voyage-stage'), id).toHaveAttribute('data-status', 'ready', { timeout: 20_000 })
  }
  await completeExp1(fresh)
  await fresh.reload()
  await expect(fresh.getByText('Experiment 1 complete.')).toBeVisible()
  await fresh.goto('/#/explore')
  await expect(fresh.locator('.th-progress')).toContainText('1 of 6 investigations complete')
})

test('uses the bundled fonts, even offline', async ({ page, context }) => {
  await page.goto('/#/explore')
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
  // Nothing older is running that page, so there is nothing to update. (Ported from town-firefox-fix ab782a8,
  // readiness check moved from the old town heading to the landing heading.)
  const prompt = page.getByText('A new version is ready. Reload to update.')
  const swState = () =>
    page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration()
      return JSON.stringify({ controlled: navigator.serviceWorker.controller !== null, installing: r?.installing?.state, waiting: r?.waiting?.state, active: r?.active?.state })
    })
  for (let i = 0; i < 4; i++) {
    await page.goto('about:blank')
    await page.goto('/#/')
    await expect(page.getByRole('heading', { name: 'A coast under threat. A mystery to uncover.' })).toBeAttached()
    await page.waitForTimeout(400)
    expect(await prompt.count(), `visit ${i + 1}: ${await swState()}`).toBe(0)
  }
  await waitForServiceWorker(page)
  await page.reload()
  await page.waitForTimeout(400)
  expect(await prompt.count(), `after install: ${await swState()}`).toBe(0)
})
