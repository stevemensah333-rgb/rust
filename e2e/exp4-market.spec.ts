// Experiment 4 as the market game: a full play-through with real clicks and a
// real drag, saved progress, old saves, phones and accessibility.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, flushSaves, stageSettled, test, settleAnimations } from './helpers.ts'

const LAB = '#/experiment/poly-coat'
const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
const axe = async (page: Page, where: string) => {
  await settleAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => v.id), where).toEqual([])
}
async function toTests(page: Page) {
  await tap(page, 'Help the sellers')
  await tap(page, 'Set up the bench')
  await tap(page, 'Sand one half')
  await tap(page, 'Make predictions')
  await tap(page, 'Strong acid')
  await tap(page, 'Yes, it will attack it')
  await tap(page, 'Start testing')
}
const SEEN = [
  ['Cola', 'It went a little dull, slowly'],
  ['Strong base', 'Lots of bubbles, and metal is going'],
  ['Water', 'Almost no change'],
  ['Copper sulfate \\+ salt', 'A reddish-brown layer grew on it'],
  ['Vinegar', 'It went a little dull, slowly'],
  ['Strong acid', 'Lots of bubbles, and metal is going'],
] as const

test('Exp4 market: a full game completes the official lab and earns the Market Friends badge', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the market' })).toBeVisible()
  await stageSettled(page)
  await toTests(page)
  await axe(page, 'testing')
  const points = page.locator('.is-points dd')

  // The first jar is dragged to the beaker, and described wrongly once.
  const [a, b] = [(await page.locator('[data-drag="cola"]').boundingBox())!, (await page.locator('[data-drop="beaker"]').boundingBox())!]
  await page.mouse.move(a.x + 20, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByText(/^Watch the strip/)).toBeVisible()
  await tap(page, 'Almost no change')
  await expect(page.getByText(/^Look again through the magnifier/)).toBeVisible()
  for (const [i, [m, seen]] of SEEN.entries()) {
    if (i > 0) await tap(page, new RegExp(`^${m}: Test`))
    await tap(page, seen)
  }
  await expect(points).toHaveText('110')
  await expect(page.locator('.market-log')).toContainText('Red-brown layer')

  // The log asks for the learner's own words first.
  await tap(page, 'Look inside a can')
  await expect(page.getByText(/^Kwabena wants your own words/)).toBeVisible()
  await page.locator('#market-log').fill('Both strong liquids bubbled.')
  await tap(page, 'Look inside a can')

  // A sealed can is never poured on; the other order mistakes are explained.
  await tap(page, 'Pour in copper sulfate and salt')
  await expect(page.getByText(/^Stop! The can is still sealed/)).toBeVisible()
  await tap(page, 'Sand off the paint')
  await tap(page, 'Hang it from a rod')
  await expect(page.getByText(/the can is still closed/)).toBeVisible()
  await tap(page, 'Open it, empty it, fill it with water')

  // Progress survives closing the page, once the save has landed.
  await expect(page.getByText(/^The pressure is gone/)).toBeVisible()
  await page.waitForTimeout(500)
  await flushSaves(page)
  await page.reload()
  await tap(page, 'Hang it from a rod')
  await tap(page, /^It will stay in place/)
  await tap(page, 'Pour in copper sulfate and salt')
  await expect(points).toHaveText('110')
  await tap(page, /^Its chloride ions/)
  await expect(points).toHaveText('190')
  await expect(page.locator('.market-label.is-liner')).toBeVisible()
  await axe(page, 'liner')
  await tap(page, /^Answer Kwabena/)
  const right = [/^A thin natural aluminium oxide/, /^The oxide is a thin natural/, /dulled slightly/, /^The weak acids slowly/, /^Aluminium \(and its oxide\)/, /^Hydrogen gas, produced/, /^The polymer resists/, /^Deposited copper metal/, /^pH strength alone/, /^Rely on an intact/]
  for (const [i, r] of right.entries()) {
    await tap(page, r)
    await tap(page, i === 9 ? 'Tell the sellers' : 'Next')
  }

  await expect(page.getByRole('heading', { name: 'You made friends at the market!' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Market Friends' })).toContainText('not a professional qualification')
  await expect(page.getByRole('region', { name: 'Career card: Coatings inspector' })).toContainText('What they studied')
  const photo = page.getByRole('img', { name: /^A framed picture of you with Inspector Kwabena/ })
  expect(await photo.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByText('Your best: 340 points, 2 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 4 complete.')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/guide/i)
  await axe(page, 'friends')
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp4 market: an unreadable save still opens the game, never the plain version', async ({ page }) => {
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the market' })).toBeVisible()
  await page.evaluate(async () => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const r = db.transaction('meta', 'readwrite').objectStore('meta').put({ key: 'market:explore', value: { version: 1, current: { step: 'old' }, best: null }, schemaVersion: 4 })
      r.onsuccess = () => ok()
    })
    db.close()
  })
  await flushSaves(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Welcome to the market' })).toBeVisible()
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp4 market: fits a ${width}px phone`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await page.goto(LAB)
    await toTests(page)
    for (const b of await page.locator('.voyage-spots [data-drag]').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(24)
    await tap(page, /^Copper sulfate \+ salt: Test/)
    await tap(page, 'A reddish-brown layer grew on it')
    const table = page.locator('.market-log')
    expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await axe(page, 'phone')
  })
