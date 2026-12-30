// V3.2 Task 8: the town's look follows the learner's own evidence, on a real
// build. A fresh town shows the rusty pier, no shipyard anode, no workshop
// display and no market stall, with the "this town is a model" caption.
// Experiment 1's game sets the pier: the map draws the protection the ship
// reached harbour with, and the harbour panel names it in words. A pier
// decision saved before v3 still counts. Clearing local data brings the
// default town back: the town stores nothing of its own.
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { completeExp1, plant, sixLabs } from './labRun.ts'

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

test('the protection chosen in Experiment 1 changes the harbour, an older pier decision still counts, and clearing data reverts it', async ({ page }) => {
  test.setTimeout(180_000)
  // A learner who finished the lab and the pier decision before v3 keeps what they earned.
  await openHub(page)
  await plant(page, [
    ...sixLabs().slice(0, 1),
    { key: 'townChallenge:explore:pier-protection', value: { version: 1, challengeId: 'pier-protection', completed: true, firstTryComplete: true, choiceId: 'galvanise', justificationId: 'zinc-corrodes-instead', attempts: 1, updatedAt: 1 } },
  ])
  await expect(town(page)).toHaveAttribute('data-town-pier', 'galvanised')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
  await pin(page, 'harbour').click()
  await expect(townChange(page)).toHaveText(/pier stands on new galvanised legs/)
  await expect(page.locator('.th-selected .th-app')).toHaveCount(0)

  // Playing the game with paint draws painted legs, in the map and in words.
  await page.goto('#/experiment/corrosion-exposure?from=town')
  await completeExp1(page, 'Barrier paint')
  await openHub(page)
  await expect(town(page)).toHaveAttribute('data-town-pier', 'painted')
  await expect(mapArt(page)).toHaveAttribute('data-pier', 'painted')
  await pin(page, 'harbour').click()
  await expect(townChange(page)).toHaveText(/pier legs are cleaned back to bare steel and painted/)
  await expect(town(page)).toHaveAttribute('data-town-shipyard-anode', 'false')
  await expect(town(page)).toHaveAttribute('data-town-market-stall', 'false')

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
