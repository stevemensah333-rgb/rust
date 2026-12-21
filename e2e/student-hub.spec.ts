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

test('the hub shows recent investigations, the six-lab catalogue and saved evidence from real progress', async ({ page }) => {
  await seedProgress(page, inProgress)
  await page.goto('/#/student')

  await expect(page.getByRole('heading', { level: 1, name: 'Student' })).toBeVisible()
  await expect(page.locator('.hub-plate-scene')).toBeVisible()
  await expect(page.getByRole('link', { name: /Open the town/ })).toHaveAttribute('href', '#/explore')

  // Recent: the saved shipyard investigation resumes straight into the bench.
  const resume = page.locator('.hub-row').getByRole('link', { name: 'Continue The shipyard' })
  await expect(resume).toBeVisible()
  await expect(resume).toHaveAttribute('href', '#/mission/shipyard')

  // Catalogue: all six investigations named; only the built bench links.
  for (const title of TITLES) {
    await expect(page.locator('.hub-lab').getByRole('heading', { name: new RegExp(title) })).toBeVisible()
  }
  // All six catalogue labs are complete now: five carry the specialist-bench
  // status line and Exp3 its galvanic-bench line; none is left "basic/planned".
  await expect(page.getByText('Complete lab · specialist bench ready')).toHaveCount(5)
  // Exp3 instead carries its shipyard bench action (asserted below via Continue).
  await expect(page.getByText(/Basic lab ready/)).toHaveCount(0)
  // Every catalogue lab opens from the hub.
  await expect(page.locator('a[href="#/experiment/corrosion-exposure"]')).toBeVisible()
  await expect(page.locator('a[href="#/experiment/poly-coat"]')).toBeVisible()
  await expect(page.locator('a[href="#/experiment/mr-copper-miss-sulfate"]')).toBeVisible()
  await expect(page.getByRole('link', { name: /Poly Coat/ })).toHaveCount(0)
  await expect(page.locator('.hub-lab').getByRole('link', { name: 'Continue The shipyard' })).toBeVisible()

  // Notebook: the saved prediction is filed with its answer and verdict.
  await expect(page.getByText(/You answered zinc/)).toBeVisible()
  await expect(page.getByText(/Which metal will corrode/)).toBeVisible()
})

test('the hub empty states are honest, and the built bench is always directly reachable', async ({ page }) => {
  await page.goto('/#/student')
  await expect(page.getByText('No investigations yet')).toBeVisible()
  await expect(page.getByText(/Nothing recorded yet/)).toBeVisible()
  const start = page.getByRole('link', { name: 'Start The shipyard' })
  await expect(start).toBeVisible()
  await expect(start).toHaveAttribute('href', '#/mission/shipyard')
  // The optional class-pack entry is present without gating the hub.
  await expect(page.getByRole('button', { name: 'Import a class pack' }).first()).toBeVisible()
})

test('a section deep link scrolls to and focuses that hub chapter', async ({ page }) => {
  await page.goto('/#/student?section=notebook')
  const heading = page.getByRole('heading', { name: 'Your notebook' })
  await expect(heading).toBeVisible()
  await expect(heading).toBeFocused()
})

test('no axe violations on the hub at desktop and phone sizes', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/#/student')
    await expect(page.getByRole('heading', { level: 1, name: 'Student' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Experiments' })).toBeVisible()
    await page.waitForTimeout(300)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 10_000 })
      .toBe(true)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`),
      `accessibility violations at ${viewport.width}px`,
    ).toEqual([])
  }
})
