// C06 acceptance for the core labs (Exp3, Exp1, Exp4) on a real build:
// a first-time learner starts from a short briefing with one main action and
// nothing revealed; set-up works by touch alone; reduced motion leaves
// nothing animating; and real lab evidence survives a .rustcoast backup into
// a fresh browser, resumes in the same attempt and shows in Tasks and on the
// town map. The domain rules themselves (C04 completion, old Exp1 sessions
// reloading as attempted) are unit-tested in src/sim/completion.test.ts and
// src/sim/exp1CompletionAudit.test.ts.
import { readFileSync } from 'node:fs'
import { expect, test } from './helpers.ts'
import { runCondition, openOneCupBench, openSimpleVersion } from './labRun.ts'

const CORE = [
  { id: 'fruit-juice-objective', heading: 'Experiment 3: Fruit Juice Objective', briefing: 'two different metals share one liquid' },
  { id: 'corrosion-exposure', heading: 'Experiment 1: Corrosion Exposure', briefing: 'harbour pier' },
  { id: 'poly-coat', heading: 'Experiment 4: Poly Coat', briefing: 'aluminium cans' },
] as const

for (const lab of CORE) {
  test(`first start of ${lab.id}: briefing, one main action, nothing revealed`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(`#/experiment/${lab.id}`)
    await expect(page.getByRole('heading', { name: lab.heading })).toBeVisible()
    await openSimpleVersion(page)
    await expect(page.locator('.labframe-briefing')).toContainText(lab.briefing)
    // One primary action on the page.
    await expect(page.locator('.labframe-primary:visible')).toHaveCount(1)
    // No readings, evidence table, explanation or source dossier before a trial.
    await expect(page.getByText(/Evidence from the completed trial/)).toHaveCount(0)
    await expect(page.getByText(/Meter reading:/)).toHaveCount(0)
    await expect(page.getByText('Your collected evidence')).toHaveCount(0)
    await expect(page.getByText('Where this comes from')).toBeHidden()
    await expect(page.locator('.labframe-notebook')).toBeHidden()
  })
}

test.describe('touch only, on a phone', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('each core lab is set up by tapping, then reaches the prediction', async ({ page }) => {
    // Exp3: strip tile, clip toggle, lead tile.
    await page.goto('#/experiment/fruit-juice-objective')
    await openSimpleVersion(page)
    const fruit = page.getByTestId('fruit-cell-controls')
    await fruit.locator('[data-strip="Zn"]').tap()
    await fruit.locator('.labframe-fruit-clips').tap()
    await fruit.locator('[data-leads="guide"]').tap()
    await page.getByRole('button', { name: 'Continue to prediction' }).tap()
    await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()

    // Exp1: tap a container.
    await page.goto('#/experiment/corrosion-exposure')
    await openOneCupBench(page)
    await page.locator('[data-medium="water"]').tap()
    await page.getByRole('button', { name: 'Continue to prediction' }).tap()
    await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()

    // Exp4: tap a sample card, an environment and a time step.
    await page.goto('#/experiment/poly-coat')
    await openSimpleVersion(page)
    await page.locator('[data-sample-card="lined"]').tap()
    await page.locator('[data-env="cola"]').tap()
    await page.getByRole('button', { name: 'Add 1 day' }).tap()
    await page.getByRole('button', { name: 'Continue to prediction' }).tap()
    await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  })
})

test('reduced motion: no animation keeps running after a core-lab trial', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1366, height: 768 })
  // Exp4 bare sample in strong acid draws the heat cue, the liveliest bench state.
  await page.goto('#/experiment/poly-coat')
  await openSimpleVersion(page)
  await page.locator('[data-sample-card="bare"]').click()
  await page.locator('[data-env="strongAcid"]').click()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Strong acid', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('[data-env="strongAcid"][data-vigorous="true"]')).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length))
    .toBe(0)
})

test('backup round trip: a real lab attempt restores in a fresh browser, resumes, and shows in Tasks and the town', async ({ browser, baseURL }) => {
  // Device A: one Exp4 trial through the real lab, then a backup from Your data.
  const a = await browser.newContext({ baseURL })
  const pageA = await a.newPage()
  await pageA.goto('#/experiment/poly-coat')
  await openSimpleVersion(pageA)
  await runCondition(pageA, 'poly-coat', 'water')
  await expect(pageA.getByRole('button', { name: /^(Test the next condition|Explain your results)$/ }).first()).toBeVisible()
  await pageA.goto('#/data')
  await expect(pageA.getByRole('button', { name: 'Back up my data' })).toBeEnabled()
  const [download] = await Promise.all([pageA.waitForEvent('download'), pageA.getByRole('button', { name: 'Back up my data' }).click()])
  const backupText = readFileSync(await download.path(), 'utf8')
  const backup = JSON.parse(backupText)
  expect(backup.schemaVersion).toBe(11)
  expect(backup.data.fieldObservations).toEqual([])
  expect(backup.data.experimentSessions.map((s: { experimentId: string }) => s.experimentId)).toEqual(['poly-coat'])
  await a.close()

  // Device B: fresh browser, restore, then the same attempt is there.
  const b = await browser.newContext({ baseURL })
  const pageB = await b.newPage()
  await pageB.goto('#/data')
  await pageB.getByLabel('Restore from a file').setInputFiles({ name: 'backup.rustcoast', mimeType: 'application/json', buffer: Buffer.from(backupText) })
  await pageB.getByRole('button', { name: 'Replace my data' }).click()
  await expect(pageB.getByRole('status')).toContainText('Your data is restored.')

  await pageB.goto('#/tasks')
  const row = pageB.locator('.task-row--official').filter({ hasText: 'Poly Coat' })
  await expect(row).toHaveAttribute('data-status', 'in-progress', { timeout: 15_000 })
  await expect(pageB.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
  await row.locator('a.task-go').click()
  await expect(pageB.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
  await openSimpleVersion(pageB)
  // The recorded bare-in-water trial is back on the bench (labRun uses the bare sample).
  await expect(pageB.locator('[data-env="water"][data-sample="bare"]')).toBeVisible()
  await expect(pageB.locator('.labframe-exp1-list')).toContainText(/Water — With liner: Not recorded yet · Bare: (?!Not recorded)/)
  await expect(pageB.getByText('Recorded trials: 1 of 18')).toBeVisible()
  // No briefing on a resumed attempt with evidence.
  await expect(pageB.locator('.labframe-briefing')).toHaveCount(0)

  await pageB.goto('#/explore')
  await expect(pageB.locator('main .th-pin[data-location="market"]')).toHaveAttribute('data-status', 'in-progress')
  await b.close()
})
