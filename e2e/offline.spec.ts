import { expect, exploreCreatedAt, loadedFonts, test, waitForServiceWorker } from './helpers.ts'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
})

test('[first-visit-orientation] shows and dismisses from the cached app while offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  const cue = page.getByRole('region', { name: 'Welcome to Rust Coast' })
  await expect(cue).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(cue).toBeVisible()
  await cue.getByRole('button', { name: 'Explore on my own' }).click()
  await expect(cue).toHaveCount(0)
  await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Teacher' })).toBeVisible()
})

test('the mission opens offline, from the cached lazy chunk', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/mission/shipyard')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(fresh.locator('[aria-live="polite"]')).toContainText('My new propeller is copper.')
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

test('the Quick Silver bench runs offline and keeps its recorded trial', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/experiment/quick-silver')
  const bench = fresh.getByTestId('quick-silver-bench')
  await expect(bench).toBeVisible()
  await fresh.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await fresh.getByRole('button', { name: /Standard virtual soak/ }).click()
  await fresh.getByRole('button', { name: 'Continue to prediction' }).click()
  await fresh.getByLabel('Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten', { exact: true }).check()
  await fresh.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-lifted-bright')
  await expect(bench).toHaveAttribute('data-tarnish', 'lifted')
  await expect(bench).toHaveAttribute('data-aluminium', 'darkened')

  // Wait until the device-local checkpoint save has actually landed in
  // IndexedDB (the save is queued async after the state change; reloading
  // before it commits can lose the trial on a slow runner), then reload.
  await expect
    .poll(
      () =>
        fresh.evaluate(
          () =>
            new Promise<string>((resolve, reject) => {
              const open = indexedDB.open('rust-coast')
              open.onerror = () => reject(open.error)
              open.onsuccess = () => {
                const get = open.result.transaction('meta').objectStore('meta').getAll()
                get.onsuccess = () => resolve(JSON.stringify(get.result))
                get.onerror = () => reject(get.error)
              }
            }),
        ),
      { timeout: 15_000 },
    )
    .toContain('quick-silver-lifted-bright')

  // The recorded trial-on evidence survives an offline reload (checkpoint resume).
  await fresh.reload()
  const resumed = fresh.getByTestId('quick-silver-bench')
  await expect(resumed).toBeVisible()
  await expect(resumed.locator('[data-recorded-code="quick-silver-lifted-bright"]')).toBeVisible({ timeout: 15_000 })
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
