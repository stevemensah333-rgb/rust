// V3.2 Task 8: the town's look follows the learner's own evidence, on a real
// build. A fresh town shows the rusty pier, no shipyard anode, no workshop
// display and no market stall, with the "this town is a model" caption.
// After completing Exp1 through the real lab and making the pier decision,
// the map draws the chosen plan and the harbour panel names it in words. A
// later check that does not fit keeps the winning plan, after a reload too
// (owner ruling, 24 Dec 2026). Clearing local
// data brings the default town back: the town stores nothing of its own.
// The full Exp1 run is Chromium-scoped, like the other Exp1 journeys; the
// mapping and the 3D meshes are covered by unit tests.
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { completeExp1, savedChallengeAttempts } from './labRun.ts'

const town = (page: Page) => page.locator('main.th')
const mapArt = (page: Page) => page.getByTestId('town-map').locator('svg g[data-pier]')
const pin = (page: Page, id: string) => page.locator(`main .th-pin[data-location="${id}"]`)
const townChange = (page: Page) => page.locator('.th-selected').getByTestId('town-change')

async function openHub(page: Page) {
  await page.goto('#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
}

async function expectDefaultTown(page: Page) {
  await expect(town(page)).toHaveAttribute('data-town-pier', 'corroded')
  await expect(town(page)).toHaveAttribute('data-town-shipyard-anode', 'false')
  await expect(town(page)).toHaveAttribute('data-town-workshop-display', 'false')
  await expect(town(page)).toHaveAttribute('data-town-market-stall', 'false')
  await expect(mapArt(page)).toHaveAttribute('data-pier', 'corroded')
  await expect(mapArt(page)).toHaveAttribute('data-shipyard-anode', 'false')
  await expect(page.getByTestId('town-map').locator('[data-piece]')).toHaveCount(0)
  for (const id of ['harbour', 'shipyard', 'materials-workshop', 'market']) {
    await pin(page, id).click()
    await expect(townChange(page)).toHaveCount(0)
  }
}

test.use({ viewport: { width: 1366, height: 768 } })

test('a fresh town is the default model town, with the model caption and no changes', async ({ page }) => {
  await openHub(page)
  await expect(page.getByText('This town is a model. It does not show a real structure.')).toBeVisible()
  await expectDefaultTown(page)
})

test('the pier decision changes the town, a later wrong check never draws a wrong plan, and clearing data reverts it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
  test.setTimeout(180_000)

  await page.goto('#/experiment/corrosion-exposure?from=town')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await completeExp1(page)

  // Completing the lab alone changes no structure: the decision does.
  await openHub(page)
  await expect(town(page)).toHaveAttribute('data-town-pier', 'corroded')

  // Decide: clean back to bare steel and paint, because it keeps seawater and air off.
  await page.goto('#/challenge/pier-protection')
  await page.getByRole('radio', { name: /Clean the legs back to bare steel/ }).check()
  await page.getByRole('radio', { name: /keeps seawater and air off the steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await page.locator('[data-outcome="paint-coat"]').getByRole('link', { name: 'Back to the town' }).click()

  // The map draws painted legs, and the harbour panel says so in words.
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(town(page)).toHaveAttribute('data-town-pier', 'painted')
  await expect(mapArt(page)).toHaveAttribute('data-pier', 'painted')
  await pin(page, 'harbour').click()
  await expect(townChange(page)).toHaveText(/pier legs are cleaned back to bare steel and painted/)
  // Other places are unchanged.
  await expect(town(page)).toHaveAttribute('data-town-shipyard-anode', 'false')
  await expect(town(page)).toHaveAttribute('data-town-market-stall', 'false')

  // A later check that does not fit (owner ruling, 24 Dec 2026: keep the
  // winning plan): the wrong outcome shows for this visit only, the saved
  // plan stays the painted one, and the town keeps drawing it.
  await page.goto('#/challenge/pier-protection')
  await expect(page.locator('[data-outcome="paint-coat"]')).toBeVisible()
  await page.getByRole('radio', { name: /Hose the legs with seawater/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="seawater-rinse"]')).toContainText('Your decision here is already done.')
  await expect.poll(() => savedChallengeAttempts(page, 'explore', 'pier-protection')).toBe(2)
  await page.reload()
  await expect(page.locator('[data-outcome="paint-coat"]')).toBeVisible()
  await expect(page.getByRole('radio', { name: /Clean the legs back to bare steel/ })).toBeChecked()
  await openHub(page)
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
  await expect(town(page)).toHaveAttribute('data-town-pier', 'painted')
  await expect(mapArt(page)).toHaveAttribute('data-pier', 'painted')
  await pin(page, 'harbour').click()
  await expect(townChange(page)).toHaveText(/pier legs are cleaned back to bare steel and painted/)

  // Checking a plan that fits again shows it: galvanised legs.
  await page.goto('#/challenge/pier-protection')
  await page.getByRole('radio', { name: /Use galvanised steel/ }).check()
  await page.getByRole('radio', { name: /Zinc is more reactive than steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="galvanise"]')).toBeVisible()
  await openHub(page)
  await expect(town(page)).toHaveAttribute('data-town-pier', 'galvanised')
  await expect(mapArt(page)).toHaveAttribute('data-pier', 'galvanised')

  // Clear local data: the town is the default town again.
  await page.goto('#/data')
  await page.getByRole('button', { name: 'Clear local data' }).click()
  await page.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByRole('status')).toHaveText('Local data cleared. A fresh explorer profile has been created.')
  await openHub(page)
  await expectDefaultTown(page)
})

test.describe('on a 390 px phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('a selected pin near the map edge keeps its whole name on the map', async ({ page }) => {
    await openHub(page)
    const map = await page.getByTestId('town-map').boundingBox()
    for (const id of ['materials-workshop', 'shipyard', 'plating-facility']) {
      await pin(page, id).click()
      await expect(pin(page, id)).toHaveAttribute('aria-pressed', 'true')
      const box = (await pin(page, id).boundingBox())!
      expect(box.x, id).toBeGreaterThanOrEqual(map!.x)
      expect(box.x + box.width, id).toBeLessThanOrEqual(map!.x + map!.width)
    }
  })
})
