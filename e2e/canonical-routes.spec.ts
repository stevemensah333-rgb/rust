// V3.1 C02: one official investigation, one saved attempt, whichever route
// the learner takes. Exp1 is started from the landing catalogue, then reopened
// from the town hub and from the student hub: each time the same attempt
// resumes (prediction stage, same liquid), and only the "back" link changes.
import { expect, test } from './helpers.ts'
import { openOneCupBench } from './labRun.ts'

async function savedPhase(page: import('@playwright/test').Page): Promise<string | null> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('rust-coast')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise<string | null>((resolve, reject) => {
        const req = db.transaction('meta', 'readonly').objectStore('meta').get('experimentSession:explore:corrosion-exposure')
        req.onsuccess = () => resolve((req.result as { value?: { state?: { phase?: string } } } | undefined)?.value?.state?.phase ?? null)
        req.onerror = () => reject(req.error)
      })
    } finally {
      db.close()
    }
  })
}

test('landing, town and hub open the same Exp1 attempt; back follows the route', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })

  // Landing catalogue → Exp1, set up salt water, reach the prediction stage.
  await page.goto('/')
  const exp1 = page.locator('.exp-row').filter({ hasText: 'Corrosion Exposure' })
  await exp1.getByRole('link', { name: 'Open the experiment lab' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.locator('.mission-exit a')).toHaveText('Back to the landing page')
  await openOneCupBench(page)
  await page.locator('[data-medium="saltWater"]').click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  await expect.poll(() => savedPhase(page)).toBe('predict')

  // Town hub: the harbour's selected place → the same attempt resumes, by keyboard.
  await page.goto('/#/explore')
  const harbour = page.locator('main .th-pin[data-location="harbour"]')
  await harbour.focus()
  await page.keyboard.press('Enter')
  const townLink = page.locator('.th-selected').getByRole('link', { name: /investigation/ })
  await expect(townLink).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=town')
  await townLink.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  const back = page.locator('.mission-exit a')
  await expect(back).toHaveText('Back to the town')
  await expect(back).toHaveAttribute('href', '#/explore')

  // Tasks (A03) → still the same attempt, back goes to Tasks.
  await page.goto('/#/tasks')
  await page.locator('.task-row').filter({ hasText: 'Corrosion Exposure' }).locator('a.task-go').click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  await expect(page.getByLabel('Salt water', { exact: true })).toBeVisible()
  await expect(back).toHaveText('Back to your tasks')
  await expect(back).toHaveAttribute('href', '#/tasks')

  // Navigation never started a new attempt or moved the saved stage.
  expect(await savedPhase(page)).toBe('predict')
})
