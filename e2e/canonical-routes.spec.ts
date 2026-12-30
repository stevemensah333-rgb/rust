// V3.1 C02: one official investigation, one saved attempt, whichever route
// the learner takes. Exp1 is started from the landing catalogue, then reopened
// from the town hub and from the student hub: each time the same attempt
// resumes (same step, same cup filled), and only the "back" link changes.
import { expect, test } from './helpers.ts'
import { savedRow } from './labRun.ts'

const step = async (page: import('@playwright/test').Page) => (await savedRow<{ current: { step: string } }>(page, 'voyage:explore'))?.current.step

test('landing, town and hub open the same Exp1 attempt; back follows the route', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })

  // Landing catalogue → Exp1, fill one cup.
  await page.goto('/')
  const exp1 = page.locator('.exp-row').filter({ hasText: 'Corrosion Exposure' })
  await exp1.getByRole('link', { name: 'Open the experiment lab' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.locator('.mission-exit a')).toHaveText('Back to the landing page')
  for (const c of ['anode', 'cathode', 'metallic path', 'electrolyte']) await page.getByRole('button', { name: `Meet the ${c}` }).click()
  await page.getByRole('button', { name: 'Go to the test bench' }).click()
  await page.getByRole('button', { name: /^Cup 2 .*pour it in/ }).click()
  await expect(page.getByText('1 of 4 cups filled')).toBeVisible()
  await expect.poll(() => step(page)).toBe('pour')

  // Town hub: the harbour's selected place → the same attempt resumes, by keyboard.
  await page.goto('/#/explore')
  const harbour = page.locator('main .th-pin[data-location="harbour"]')
  await harbour.focus()
  await page.keyboard.press('Enter')
  const townLink = page.locator('.th-selected').getByRole('link', { name: /investigation/ })
  await expect(townLink).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=town')
  await townLink.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('1 of 4 cups filled')).toBeVisible()
  const back = page.locator('.mission-exit a')
  await expect(back).toHaveText('Back to the town')
  await expect(back).toHaveAttribute('href', '#/explore')

  // Tasks (A03) → still the same attempt, back goes to Tasks.
  await page.goto('/#/tasks')
  await page.locator('.task-row').filter({ hasText: 'Corrosion Exposure' }).locator('a.task-go').click()
  await expect(page.getByText('1 of 4 cups filled')).toBeVisible()
  await expect(back).toHaveText('Back to your tasks')
  await expect(back).toHaveAttribute('href', '#/tasks')

  // Navigation never started a new attempt or moved the saved stage.
  expect(await step(page)).toBe('pour')
})
