// Experiment 5 as the restoration studio game: a full play-through with real
// clicks and a real drag, saved progress, old saves, phones and accessibility.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, flushSaves, stageSettled, test, settleAnimations } from './helpers.ts'

const LAB = '#/experiment/quick-silver'
const FADED = 'The dark tarnish faded and the silver is bright'
const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
const axe = async (page: Page, where: string) => {
  await settleAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => v.id), where).toEqual([])
}
async function toTest(page: Page) {
  await tap(page, 'Start work')
  await tap(page, 'Make predictions')
  await tap(page, 'Yes, it will fade')
  await tap(page, 'No, it will stay dark')
  await tap(page, 'No, it will stay dark')
  await tap(page, 'Set up the spoons')
}

test('Exp5 studio: a full game completes the official lab and earns Nanah’s stamp', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the studio' })).toBeVisible()
  await stageSettled(page)
  await toTest(page)
  await axe(page, 'placing')
  const points = page.locator('.is-points dd')

  // One spoon is dragged, one place is tapped, one spoon is tapped.
  const [a, b] = [(await page.locator('[data-drag="spoon"]').boundingBox())!, (await page.locator('[data-drop="noncontact"]').boundingBox())!]
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('[data-drop="noncontact"]')).toHaveCount(0)
  await tap(page, /^On the foil: put/)
  await tap(page, /^Dark spoon/)
  await tap(page, 'Start the timer')
  await expect(page.getByText(/^Several minutes pass/)).toBeVisible()
  await tap(page, 'It is still dark')
  await expect(page.getByText(/^Look at that spoon again/)).toBeVisible()
  await tap(page, FADED)
  await tap(page, 'It is still dark')
  await tap(page, 'It is still dark')
  await expect(points).toHaveText('80')

  // Bare hands are stopped; the towel only dries.
  await tap(page, 'With my bare hands')
  await expect(page.getByText(/^Stop! Hot water/)).toBeVisible()
  await tap(page, 'With oven mitts')
  await expect(page.getByText(/The towel only dries them/)).toBeVisible()
  await expect(points).toHaveText('80')
  await tap(page, 'Find out why')
  await expect(page.getByText(/^Nanah wants your own words/)).toBeVisible()
  await page.locator('#studio-log').fill('Only the spoon on the foil in the bath went bright.')
  await tap(page, 'Find out why')

  await tap(page, 'The aluminium foil')
  await axe(page, 'close-up')
  await tap(page, 'Next')
  await tap(page, 'The electrolyte')
  await expect(page.getByText(/^That spoon was in the bath/)).toBeVisible()
  await tap(page, 'The metallic pathway')
  await expect(page.getByText(/^Yes. The metals did not touch/)).toBeVisible()
  await page.waitForTimeout(500)

  // Progress survives closing the page.
  await flushSaves(page)
  await page.reload()
  await tap(page, 'The electrolyte')
  await tap(page, 'Try it on a part')
  await expect(page.getByText('Signal: noisy')).toBeVisible()
  await tap(page, 'Put it in the bath, touching the foil')
  await expect(page.getByText('Signal: clear')).toBeVisible()
  await expect(page.getByText(/A real aircraft part never goes in a bath like this/)).toBeVisible()
  await axe(page, 'plate')
  await tap(page, /^Answer Nanah/)
  const right = [/^Touching completes an electrical/, /^The silver compound \(mainly/, /^Aluminium atoms give up/, /^With the same electrolyte and soak/, /^This model shows a chemical/]
  for (const [i, r] of right.entries()) {
    await tap(page, r)
    await tap(page, i === 4 ? 'Show Nanah your work' : 'Next')
  }

  await expect(page.getByRole('region', { name: 'Surface restoration' })).toContainText('Approved by Nanah')
  await expect(page.getByText('It is not a professional qualification')).toBeVisible()
  await expect(page.getByText('Your best: 280 points, 2 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 5 complete.')).toBeVisible()
  // Exp5 has no career card by design (src/content/careers.ts).
  await expect(page.getByRole('region', { name: /^Career card/ })).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText(/guide/i)
  await axe(page, 'stamp')
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp5 studio: an unreadable save still opens the game, never the plain version', async ({ page }) => {
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the studio' })).toBeVisible()
  await page.evaluate(async () => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const r = db.transaction('meta', 'readwrite').objectStore('meta').put({ key: 'studio:explore', value: { version: 1, current: { step: 'old' }, best: null }, schemaVersion: 4 })
      r.onsuccess = () => ok()
    })
    db.close()
  })
  await flushSaves(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to the studio' })).toBeVisible()
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp5 studio: fits a ${width}px phone`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto(LAB)
    await toTest(page)
    for (const b of await page.locator('.voyage-spots button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    for (let i = 0; i < 3; i++) await tap(page, /^Dark spoon/)
    await tap(page, 'Start the timer')
    await tap(page, FADED)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await axe(page, 'phone')
  })
