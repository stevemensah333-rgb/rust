// The summer ending: closed until all six official labs are complete, then ten
// jobs and a goodbye, by click and keyboard, on desktop and phones.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, flushSaves, stageSettled, test, settleAnimations } from './helpers.ts'

const axe = async (page: Page, where: string) => {
  await settleAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => v.id), where).toEqual([])
}
/** Saves finished labs for the learner, as the app would. */
async function seed(page: Page, labs: number) {
  // Six labs, then one game; src/data/ending.test.ts writes this file.
  const saved = JSON.parse(readFileSync(new URL('./fixtures/six-labs.json', import.meta.url), 'utf8')) as { key: string }[]
  const rows = [...saved.slice(0, labs), saved[6]!]
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('0 of 6 investigations complete')).toBeVisible()
  await page.evaluate(async (all) => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const tx = db.transaction('meta', 'readwrite')
      for (const row of all) tx.objectStore('meta').put(row)
      tx.oncomplete = () => ok()
    })
    db.close()
  }, rows)
  await flushSaves(page)
  await page.reload()
  await expect(page.locator('main').getByText(`${labs} of 6 investigations complete`)).toBeVisible()
}

test('Ending: stays closed until all six labs are complete, and says what is left', async ({ page }) => {
  await seed(page, 5)
  await expect(page.getByRole('link', { name: 'See your summer ending' })).toHaveCount(0)
  await page.goto('#/explore')
  await expect(page.getByText('Finish all six labs to see your summer ending.')).toBeVisible()
  // The last sign-off does not offer it while a lab is still open.
  await page.goto('#/experiment/silver-pennies')
  await expect(page.getByRole('heading', { name: 'Signed off!' })).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(800)
  await expect(page.getByRole('link', { name: 'See your summer ending' })).toHaveCount(0)
  await page.goto('#/ending')
  await expect(page.getByRole('heading', { name: 'Your summer is not over yet' })).toBeVisible()
  await expect(page.getByText('You have finished 5 of 6 labs.')).toBeVisible()
  await axe(page, 'closed')
  await page.getByRole('link', { name: 'Choose your next lab' }).click()
  await expect(page).toHaveURL(/#\/tasks$/)
})

test('Ending: opens from Tasks and the town, shows the totals, ten jobs and a goodbye', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await seed(page, 6)
  await page.locator('main').getByRole('link', { name: 'See your summer ending' }).click()
  await expect(page.getByRole('heading', { name: 'All six labs are done!' })).toBeVisible({ timeout: 20_000 })
  await stageSettled(page, 20_000)
  // One game finished; the other labs were done in the simple version.
  await expect(page.getByRole('row', { name: /Silver Pennies/ })).toContainText('390 points, 3 of 3 stars')
  await expect(page.getByRole('row', { name: /Poly Coat/ })).toContainText('Lab done')
  await expect(page.locator('.voyage-meters')).toContainText('3 of 18')
  await axe(page, 'welcome')
  await page.getByRole('button', { name: 'See 10 jobs that use this' }).click()
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Job ${i} of 10`)).toBeVisible()
    if (i === 4) {
      await expect(page.getByRole('heading', { name: 'Cathodic Protection and Pipeline Engineer' })).toBeFocused()
      await expect(page.locator('.ending-job')).not.toContainText('Experiment 5')
      await axe(page, 'job')
    }
    // By keyboard, as well as by mouse.
    const next = page.getByRole('button', { name: i === 10 ? 'Say goodbye' : 'Next job' })
    if (i % 2) await next.click()
    else {
      await next.focus()
      await page.keyboard.press('Enter')
    }
  }
  await expect(page.getByRole('heading', { name: 'Thank you for this summer' })).toBeVisible()
  await axe(page, 'goodbye')
  await page.locator('main').getByRole('link', { name: 'Back to the town' }).click()
  await expect(page.locator('.th').getByRole('link', { name: 'See your summer ending' })).toBeVisible()
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('6 of 6 investigations complete')).toBeVisible()
  // Kobena's sign-off offers it too.
  await page.goto('#/experiment/silver-pennies')
  await page.locator('main').getByRole('link', { name: 'See your summer ending' }).click()
  await expect(page).toHaveURL(/#\/ending$/)
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Ending: fits a ${width}px phone`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height })
    await seed(page, 6)
    await page.goto('#/ending')
    await expect(page.getByRole('heading', { name: 'All six labs are done!' })).toBeVisible({ timeout: 20_000 })
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(await over()).toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: 'See 10 jobs that use this' }).click()
    for (let i = 1; i < 10; i++) {
      expect(await over()).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: 'Next job' }).click()
    }
    await axe(page, 'phone')
  })
