// V3.2 Task 7: the optional pier protection decision for Exp1, end to end on
// a real build. Before Exp1 is completed the decision waits: the town and
// Tasks do not offer it yet, and its own page says so and links to the lab. After completing Exp1 through
// the real lab, the complete panel links to it; the seawater distractor and
// a wrong reason are modelled honestly, and a defensible plan with its reason
// completes it. Then the harbour reads Mastered, Exp1 has both marks, Harbour
// protector is earned, and 1 of 6 stays 1 of 6. Chromium-scoped like the
// other full Exp1 runs; the grading and record rules are covered by unit tests.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { completeExp1, savedChallengeAttempts } from './labRun.ts'

const pin = (page: Page, id: string) => page.locator(`main .th-pin[data-location="${id}"]`)
const selectedCard = (page: Page) => page.locator('.th-selected')
const pierRow = (page: Page) => page.getByRole('region', { name: 'Optional' }).locator('.task-row').filter({ hasText: 'Protect the Rusting Pier' })

async function openHub(page: Page) {
  await page.goto('#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
}

test.use({ viewport: { width: 1366, height: 768 } })

test('before Exp1 the pier decision waits: not offered yet, and its page points at the lab', async ({ page }) => {
  await openHub(page)
  await pin(page, 'harbour').click()
  await expect(selectedCard(page).locator('.th-app')).toHaveCount(0)

  // Tasks lists only optional tasks with somewhere to go: neither decision yet (each waits for its lab).
  await page.goto('#/tasks')
  await expect(page.getByRole('region', { name: 'Optional' })).toContainText('Spot visible corrosion')
  await expect(page.getByRole('region', { name: 'Optional' })).not.toContainText('Protect Kojo')
  await expect(pierRow(page)).toHaveCount(0)

  await page.goto('#/challenge/pier-protection')
  await expect(page.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open the Rusting Pier lab' })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=challenge')
})

test('complete Exp1, decide for the pier from the complete panel, and see the route, marks and achievement update while 6/6 does not move', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
  test.setTimeout(180_000)

  await openHub(page)
  await selectedCard(page).getByRole('link', { name: 'Start investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await completeExp1(page)

  // The complete panel links to the pier decision, like Exp3 links to the shipyard.
  const panelLink = page.getByRole('link', { name: 'Try the pier decision' })
  await expect(panelLink).toHaveAttribute('href', '#/challenge/pier-protection')
  await panelLink.click()
  await expect(page.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await expect(page.getByText(/simplified classroom model of protecting steel in the sea/)).toBeVisible()
  await expect(page.getByText(/No real corrosion rates/)).toBeVisible()
  await expect(page.locator('[data-diagram="before"]')).toBeVisible()
  await expect(page.getByText('You have completed the Rusting Pier lab.', { exact: false })).toBeVisible()

  // Ama's lines are skippable without losing the problem.
  await page.getByRole('button', { name: "Skip Ama's lines" }).click()
  await expect(page.locator('.challenge-ama')).toHaveCount(0)
  await expect(page.getByText(/Above that is the splash zone/)).toBeVisible()

  // The distractor: hosing with seawater feeds the rust.
  await page.getByRole('radio', { name: /Hose the legs with seawater/ }).check()
  await page.getByRole('radio', { name: /harder and shinier/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="seawater-rinse"]')).toBeVisible()
  await expect(page.getByText(/rust spreading faster/)).toBeVisible()
  await expect(page.locator('[data-diagram="seawater-rinse"]')).toBeVisible()

  // A good plan with a reason that does not fit it — chosen by keyboard only.
  const zinc = page.getByRole('radio', { name: /Bolt zinc blocks to the legs/ })
  await zinc.focus()
  await page.keyboard.press('Space')
  await expect(zinc).toBeChecked()
  const keepsWaterOff = page.getByRole('radio', { name: /keeps seawater and air off the steel/ })
  await keepsWaterOff.focus()
  await page.keyboard.press('Space')
  await expect(keepsWaterOff).toBeChecked()
  await page.getByRole('button', { name: 'Check my plan' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-outcome="right-move-wrong-reason"]')).toBeVisible()
  await expect(page.getByText(/Good plan, but that is not why it works/)).toBeVisible()

  // Zinc blocks, because zinc is more reactive: complete, with the splash-zone trade-off.
  await page.getByRole('radio', { name: /Zinc is more reactive than steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  const outcome = page.locator('[data-outcome="zinc-anodes"]')
  await expect(outcome).toBeVisible()
  await expect(outcome).toContainText('the blocks cannot protect it there')
  await expect(outcome).toContainText('There is no one best plan for every pier.')
  await expect(outcome).toContainText('Applied in town mark')
  await expect(page.locator('[data-diagram="zinc-anodes"]')).toBeVisible()
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => v.id), 'axe violations on the pier decision').toEqual([])

  // Back in town: Harbour protector is announced, the harbour reads Mastered, and the count is still 1 of 6.
  await outcome.getByRole('link', { name: 'Back to the town' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.getByTestId('achievement-notice').getByRole('status')).toContainText('Harbour protector')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
  await expect(pin(page, 'harbour')).toHaveAccessibleName(/Stop 1 of 6, mastered/)
  await expect(page.locator('.th-progress')).toContainText('1 of 6 investigations complete')
  await pin(page, 'harbour').click()
  const app = selectedCard(page).locator('.th-app')
  await expect(app).toContainText('Protect the Rusting Pier')
  await expect(app).toContainText('Done')
  await expect(app.getByRole('link', { name: 'Review your decision' })).toHaveAttribute('href', '#/challenge/pier-protection')

  // Tasks: the optional decision is done; the official count is unchanged.
  await page.goto('#/tasks')
  await expect(pierRow(page).locator('.task-status')).toHaveText('Done')
  await expect(page.getByRole('main').getByText('1 of 6 investigations complete')).toBeVisible()

  // Notebook: both marks for Exp1, and the achievement.
  await page.goto('#/student')
  const block = page.getByTestId('notebook-expedition')
  const exp1 = block.locator('.hub-marks-row[data-experiment="corrosion-exposure"]')
  await expect(exp1).toContainText('Completed')
  await expect(exp1).toContainText('Applied in town')
  await expect(block.locator('ul.hub-achievements [data-achievement="harbour-protector"]')).toHaveAttribute('data-earned', 'true')
  await expect(block).toContainText('1 of 6 investigations complete')

  // Reopening restores the decision and its plan.
  await page.goto('#/challenge/pier-protection')
  await expect(page.locator('[data-outcome="zinc-anodes"]')).toBeVisible()
  await expect(page.getByRole('radio', { name: /Bolt zinc blocks to the legs/ })).toBeChecked()
})

test('a later wrong check never undoes a done decision, and the page says so', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
  test.setTimeout(180_000)
  await page.goto('#/experiment/corrosion-exposure?from=town')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await completeExp1(page)
  await page.getByRole('link', { name: 'Try the pier decision' }).click()
  await page.getByRole('radio', { name: /Use galvanised steel/ }).check()
  await page.getByRole('radio', { name: /keeps seawater and air off the steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="galvanise"]')).toContainText('Both reasons fit this plan.')

  await page.getByRole('radio', { name: /Hose the legs with seawater/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  const outcome = page.locator('[data-outcome="seawater-rinse"]')
  await expect(outcome).toContainText('Your decision here is already done.')
  await expect.poll(() => savedChallengeAttempts(page, 'explore', 'pier-protection')).toBe(2)
  // Keep the winning plan (owner ruling, 24 Dec 2026): after a reload the
  // page shows the saved galvanised plan, not the wrong check.
  await page.reload()
  await expect(page.locator('[data-outcome="galvanise"]')).toContainText('Both reasons fit this plan.')
  await expect(page.getByRole('radio', { name: /Use galvanised steel/ })).toBeChecked()
  await expect(page.locator('[data-outcome="seawater-rinse"]')).toHaveCount(0)

  // Tasks and the town agree: still done.
  await page.goto('#/tasks')
  await expect(pierRow(page).locator('.task-status')).toHaveText('Done')
  await openHub(page)
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
})
