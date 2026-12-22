import AxeBuilder from '@axe-core/playwright'
import { expect, seedProgress, test } from './helpers.ts'

const TITLES = [
  'Corrosion Exposure',
  'Mr. Copper and Miss Sulfate',
  'Fruit Juice Objective',
  'Poly Coat',
  'Quick Silver',
  'Silver Pennies',
]

const inProgress = {
  id: 'explore:shipyard',
  profileId: 'explore',
  missionId: 'shipyard',
  status: 'in-progress',
  stars: 0,
  checkpoint: null,
  predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Zn' }],
  updatedAt: 5,
  schemaVersion: 2,
}

test('the notebook files saved evidence and town missions from real progress', async ({ page }) => {
  await seedProgress(page, inProgress)
  await page.goto('/#/student')

  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
  // A03: the town and the six investigations have their own places in the shell, not copies here.
  await expect(page.locator('.hub-plate-scene')).toHaveCount(0)
  await expect(page.locator('a[href^="#/experiment/"]').filter({ hasText: /Open the experiment lab/ })).toHaveCount(0)

  // Town missions: the saved shipyard mission resumes straight into the bench.
  const resume = page.locator('.hub-row').getByRole('link', { name: 'Continue The shipyard' })
  await expect(resume).toBeVisible()
  await expect(resume).toHaveAttribute('href', '#/mission/shipyard')

  // Saved predictions: filed with the answer and verdict, on notebook paper.
  await expect(page.getByText(/You answered zinc/)).toBeVisible()
  await expect(page.getByText(/Which metal will corrode/)).toBeVisible()
  await expect(page.locator('.hub-notebook-group')).toHaveCSS('background-color', 'rgb(249, 246, 237)')
})

test('Tasks lists all six official investigations from the canonical projection, each opening its own lab', async ({ page }) => {
  // A legacy town mission is history, never official credit (C02/C04).
  await seedProgress(page, { ...inProgress, status: 'solved', stars: 3 })
  await page.goto('/#/tasks')
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await expect(page.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
  const rows = page.locator('.task-list').first().locator('.task-row')
  await expect(rows).toHaveCount(6)
  for (const title of TITLES) {
    await expect(rows.filter({ hasText: title }).getByRole('heading', { name: new RegExp(title) })).toBeVisible()
  }
  for (const id of ['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies']) {
    await expect(page.locator(`.task-row a[href="#/experiment/${id}?from=tasks"]`)).toBeVisible()
  }
  await expect(page.locator('.task-row a[href^="#/mission/"]')).toHaveCount(0)
  // One current objective, one crimson action; the rest are plain.
  await expect(page.locator('.task-row[data-active]')).toHaveCount(1)
  await expect(page.locator('a.task-go-primary')).toHaveCount(1)
  // No Field Scan task is offered until Field Scan exists.
  await expect(page.getByText('Field Scan is coming soon')).toHaveCount(0)
})

test('an old Experiments section link lands on Tasks', async ({ page }) => {
  await page.goto('/#/student?section=experiments')
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await expect(page).toHaveURL(/#\/tasks$/)
})

test('the notebook empty states are honest, and the class-pack entry does not gate it', async ({ page }) => {
  await page.goto('/#/student')
  await expect(page.getByText('No town missions yet')).toBeVisible()
  await expect(page.getByText(/Nothing recorded yet/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Import a class pack' }).first()).toBeVisible()
})

test('a section deep link scrolls to and focuses that notebook chapter', async ({ page }) => {
  await page.goto('/#/student?section=notebook')
  const heading = page.getByRole('heading', { name: 'Saved predictions' })
  await expect(heading).toBeVisible()
  await expect(heading).toBeFocused()
})

test('no axe violations on Notebook and Tasks at desktop and phone sizes', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    for (const [hash, h1] of [['/#/student', 'Notebook'], ['/#/tasks', 'Tasks']] as const) {
      await page.goto(hash)
      await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible()
      await expect(page.locator('.shell-progress')).not.toHaveAttribute('data-loading', '')
      await page.waitForTimeout(300)
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 10_000 })
        .toBe(true)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`),
        `accessibility violations on ${hash} at ${viewport.width}px`,
      ).toEqual([])
    }
  }
})
