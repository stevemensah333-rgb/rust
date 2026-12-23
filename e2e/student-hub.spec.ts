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

// ---- The six-investigation catalogue in Tasks (V3.1 A06) ----

const CATALOGUE = [
  [1, 'Experiment 1: Corrosion Exposure', 'The Rusting Pier, harbour waterfront', 'What conditions affect the corrosion of iron or steel?', 'harbour'],
  [2, 'Experiment 2: Mr. Copper and Miss Sulfate', 'Materials workshop', 'Why do different metals react differently with copper ions?', 'materials-workshop'],
  [3, 'Experiment 3: Fruit Juice Objective', 'Shipyard', 'How can two different metals and a liquid form a cell with a potential difference?', 'shipyard'],
  [4, 'Experiment 4: Poly Coat', 'Market', 'Why can a protective layer change how aluminium behaves, and why does the environment matter?', 'market'],
  [5, 'Experiment 5: Quick Silver', 'Restoration studio', 'Can an electrochemical reaction reverse the dark tarnish on silver?', 'restoration-studio'],
  [6, 'Experiment 6: Silver Pennies', 'Plating facility', 'How can an external electrical source deposit a metal coating onto another metal?', 'plating-facility'],
] as const

test('the catalogue shows each investigation with its number, place, question and picture, in kit order', async ({ page }) => {
  await page.goto('/#/tasks')
  const rows = page.locator('.task-catalogue .task-row--official')
  await expect(rows).toHaveCount(6)
  for (const [i, [number, title, place, question]] of CATALOGUE.entries()) {
    const row = rows.nth(i)
    await expect(row).toHaveAttribute('data-experiment-number', String(number))
    await expect(row.getByRole('heading', { level: 3 })).toHaveText(title)
    await expect(row.locator('.task-place')).toHaveText(place)
    await expect(row.locator('.task-question')).toHaveText(question)
    await expect(row.locator('.task-status')).toHaveText('Not started')
    // The picture is decoration; the text carries the meaning.
    await expect(row.locator('svg.place-thumb')).toHaveAttribute('aria-hidden', 'true')
  }
  // Optional tasks stay out of the official list.
  await expect(page.locator('.task-catalogue')).not.toContainText('Protect Kojo')
  await expect(page.getByRole('region', { name: 'Optional' })).toContainText('Protect Kojo')
  // No teacher-assignment note in the independent explore profile.
  await expect(page.locator('.tasks-assign')).toHaveCount(0)
})

test('"See it on the town map" opens the town hub with that place selected', async ({ page }) => {
  await page.goto('/#/tasks')
  const row = page.locator('.task-row--official').filter({ hasText: 'Silver Pennies' })
  await row.getByRole('link', { name: /See it on the town map/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin[data-location="plating-facility"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.th-selected')).toHaveAttribute('data-location', 'plating-facility')
})

test('a real recorded trial shows in progress, with the question kept and the next step, in Tasks and the town alike', async ({ page }) => {
  await page.goto('/#/tasks')
  await page.locator('.task-row--official').filter({ hasText: 'Quick Silver' }).locator('a.task-go').click()
  const bench = page.getByTestId('quick-silver-bench')
  await expect(bench).toBeVisible()
  await page.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-lifted-bright')
  await page.locator('.mission-exit a').click()

  const row = page.locator('.task-row--official').filter({ hasText: 'Quick Silver' })
  await expect(row).toHaveAttribute('data-status', 'in-progress', { timeout: 15_000 })
  await expect(row.locator('.task-status')).toHaveText('In progress')
  await expect(row.locator('.task-question')).toHaveText('Can an electrochemical reaction reverse the dark tarnish on silver?')
  await expect(row.locator('.task-next')).toContainText('Next:')
  await expect(row.locator('a.task-go')).toHaveText(/Resume investigation/)
  await expect(page.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()

  // The town hub reads the same evidence.
  await page.goto('/#/explore')
  await expect(page.locator('main .th-pin[data-location="restoration-studio"]')).toHaveAttribute('data-status', 'in-progress')
})

// ---- The expedition task view (V3.1 A19) ----

test('one next step with the only crimson action, and links back to the town and notebook', async ({ page }) => {
  await page.goto('/#/tasks')
  const next = page.getByRole('region', { name: 'Your next step' })
  await expect(next).toContainText('Experiment 1: Corrosion Exposure')
  await expect(next.getByRole('link', { name: /Start investigation/ })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=tasks')
  await expect(page.locator('a.task-go-primary')).toHaveCount(1)
  await expect(next.locator('a.task-go-primary')).toHaveCount(1)
  await expect(next.getByRole('link', { name: 'Back to the town map' })).toHaveAttribute('href', '#/explore')
  await expect(next.getByRole('link', { name: 'Open your notebook' })).toHaveAttribute('href', '#/student')
  // Official investigations can never be skipped.
  await expect(page.locator('.task-catalogue').getByRole('button', { name: /Skip for now/ })).toHaveCount(0)
})

test('choosing a different next step is a remembered preference that changes no evidence', async ({ page }) => {
  await page.goto('/#/tasks')
  await page.getByRole('button', { name: /Make this my next step.*Poly Coat/ }).click()
  const next = page.getByRole('region', { name: 'Your next step' })
  await expect(next).toContainText('Experiment 4: Poly Coat')
  await expect(page.locator('.tasks-said')).toHaveText('Experiment 4: Poly Coat is now your next step.')
  await expect(page.locator('.task-row--official[data-active]')).toHaveAttribute('data-experiment-number', '4')
  await expect(page.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
  for (const row of await page.locator('.task-row--official').all()) await expect(row).toHaveAttribute('data-status', 'not-started')
  // Remembered, and the town hub and shell follow the same objective.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Your next step' })).toContainText('Experiment 4: Poly Coat')
  await page.goto('/#/explore')
  await expect(page.locator('main .th-pin[data-location="market"]')).toHaveAttribute('data-objective', 'true')
  await expect(page.getByRole('region', { name: 'Current objective' })).toContainText('Experiment 4: Poly Coat')
})

test('an optional task can be skipped and brought back; it never touches the six', async ({ page }) => {
  await page.goto('/#/tasks')
  const optional = page.getByRole('region', { name: 'Optional' })
  const row = optional.locator('.task-row').filter({ hasText: 'Protect Kojo' })
  await row.getByRole('button', { name: /Skip for now/ }).click()
  await expect(row).toHaveAttribute('data-skipped', '')
  await expect(row.locator('.task-status')).toHaveText('Skipped for now')
  await expect(row.getByRole('link', { name: /Open the challenge/ })).toHaveCount(0)
  await expect(page.locator('.tasks-said')).toContainText('skipped for now')
  await expect(page.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
  await page.reload()
  await expect(row.locator('.task-status')).toHaveText('Skipped for now')
  await row.getByRole('button', { name: /Bring it back/ }).click()
  await expect(row).not.toHaveAttribute('data-skipped', '')
  await expect(row.getByRole('link', { name: /Open the challenge/ })).toBeVisible()
})

test('Tasks preferences are keyboard operable', async ({ page }) => {
  await page.goto('/#/tasks')
  const make = page.getByRole('button', { name: /Make this my next step.*Silver Pennies/ })
  await make.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Your next step' })).toContainText('Experiment 6: Silver Pennies')
})
