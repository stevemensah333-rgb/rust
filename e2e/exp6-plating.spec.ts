// Experiment 6 as the plating floor game: a full play-through with real clicks
// and a real drag, saved progress, old saves, phones and accessibility.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, flushSaves, stageSettled, test, settleAnimations } from './helpers.ts'

const LAB = '#/experiment/silver-pennies'
const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
const axe = async (page: Page, where: string) => {
  await settleAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => v.id), where).toEqual([])
}
const COAT = 'A silver-coloured coat forms on the penny'
const NONE = 'Still copper-coloured, no coat'
async function toWire(page: Page) {
  await tap(page, 'Start the last lab')
  await tap(page, 'Next')
  await tap(page, 'Go to the bench')
  await tap(page, /^Put on gloves/)
  await tap(page, 'Wire the battery')
}
async function run(page: Page, guess: string, sight: string) {
  await tap(page, guess)
  await tap(page, 'Start the run')
  await tap(page, sight)
}

test('Exp6 plating: a full game completes the official lab and earns Kobena’s sign-off', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the plating floor' })).toBeVisible({ timeout: 20_000 })
  await stageSettled(page)
  await toWire(page)
  await axe(page, 'wiring')
  const points = page.locator('.is-points dd')
  await expect(points).toHaveText('20')

  // The red lead is dragged to the wrong place: nobody says so, the run shows it.
  const [a, b] = [(await page.locator('[data-drag="red"]').boundingBox())!, (await page.locator('[data-drop="penny"]').boundingBox())!]
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByText('Red is on the wire to the penny, and black is on the zinc.')).toBeVisible()
  await tap(page, 'Go on')
  await tap(page, COAT)
  await tap(page, 'Start the run')
  await tap(page, 'A bright, silver-coloured coat')
  await expect(page.getByText(/^Look at the penny again/)).toBeVisible()
  await tap(page, NONE)
  await expect(page.getByText(/^No coat. Swap the leads/)).toBeVisible()
  await expect(points).toHaveText('20')
  await tap(page, 'Swap the leads')
  await run(page, COAT, 'A bright, silver-coloured coat')
  await axe(page, 'run')
  await page.waitForTimeout(500)

  // Progress survives closing the page.
  await flushSaves(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Run 3 of 4' })).toBeVisible({ timeout: 20_000 })
  await run(page, 'No zinc coat forms on the penny', NONE)
  await tap(page, 'Flip the penny')
  await run(page, COAT, 'A silver-coloured coat, but duller')
  await tap(page, 'Finish the penny')
  await expect(page.getByText(/^Kobena wants your own words/)).toBeVisible()
  await page.locator('#plating-log').fill('A coat formed only with red on zinc and the battery on.')
  await tap(page, 'Finish the penny')

  await tap(page, /^Lift it out quickly/)
  await expect(page.getByText(/hydrogen can burn/).first()).toBeVisible()
  await tap(page, /^Break the circuit/)
  await tap(page, 'Next')
  await tap(page, /^Pat it/)
  await tap(page, 'Next')
  await tap(page, 'Play the bonus round')
  await tap(page, 'Zinc')
  await tap(page, 'Next')
  await tap(page, 'The zinc is pulled off there')
  await axe(page, 'stray current')
  await tap(page, 'Next')
  await tap(page, 'Where the current comes out')
  await tap(page, /^Answer Kobena/)

  const right = [/^Zinc is the anode connected/, /^Zinc ions gain electrons/, /^Zinc atoms lose electrons/, /^The external source supplies/, null, /^A silver-coloured zinc coating now/, /^Prolonged plating can look/, /^Hydrogen bubbles may occur/]
  for (const [i, r] of right.entries()) {
    if (r) await tap(page, r)
    else {
      // Several right answers: a missing tick is not enough.
      await page.getByRole('checkbox', { name: /^Reversed polarity/ }).click()
      await tap(page, 'Check my answer')
      await expect(page.getByText(/Hint:/)).toBeVisible()
      await page.getByRole('checkbox', { name: /^Incomplete/ }).click()
      await page.getByRole('checkbox', { name: /^No-power control/ }).click()
      await axe(page, 'ticks')
      await tap(page, 'Check my answer')
    }
    await tap(page, i === right.length - 1 ? 'Hand in your report' : 'Next')
  }

  await expect(page.getByRole('region', { name: 'Final lab signed off' })).toContainText('Kobena, manufacturing engineer')
  await expect(page.getByRole('region', { name: 'Career card: Cathodic protection technician' })).toContainText('What they studied')
  await expect(page.getByText('It is not a professional qualification')).toBeVisible()
  await expect(page.getByText('Your best: 295 points, 2 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 6 complete.')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/guide/i)
  await axe(page, 'sign-off')
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp6 plating: an unreadable save still opens the game, never the plain version', async ({ page }) => {
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the plating floor' })).toBeVisible({ timeout: 20_000 })
  await page.evaluate(async () => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const r = db.transaction('meta', 'readwrite').objectStore('meta').put({ key: 'plating:explore', value: { version: 1, current: { step: 'old' }, best: null }, schemaVersion: 4 })
      r.onsuccess = () => ok()
    })
    db.close()
  })
  await flushSaves(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to the plating floor' })).toBeVisible({ timeout: 20_000 })
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp6 plating: fits a ${width}px phone`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto(LAB)
    await toWire(page)
    for (const b of await page.locator('.voyage-spots button').all()) {
      const box = (await b.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.width).toBeGreaterThanOrEqual(44)
    }
    await tap(page, /^Zinc strip: connect/)
    await tap(page, 'Go on')
    await run(page, COAT, 'A bright, silver-coloured coat')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await axe(page, 'phone')
  })
