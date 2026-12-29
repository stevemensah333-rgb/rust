// Experiment 4 (Poly Coat) end-to-end journey on a real build: prediction
// before results, a vigorous bare-aluminium strong-acid trial, the layered
// cross-section, the full ten-item explanation (observation vs
// interpretation, passivation vs polymer, amphoteric attack, hydrogen,
// liner-remains, copper-not-rust, pH caution, panel application), a retry
// with the lined sample shielded in water, the fictional panel-inspection
// strip reading recorded evidence, and the teacher lesson appearing in the
// teacher workspace. Chromium-scoped like the other full journeys: the
// derivation matrix is covered by domain tests and the generic lab flow by
// labframe.spec.ts on every browser.
import { expect, test } from './helpers.ts'
import { finishRemaining, nextCondition, openSimpleVersion } from './labRun.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /thin natural aluminium oxide film/,
  /applied plastic coating from making the can/,
  /bare sample in vinegar dulled slightly/,
  /weak acids slowly disturb the oxide film/,
  /amphoteric: strong acid and strong base/,
  /Hydrogen gas, produced as the aluminium itself reacts/,
  /polymer resists those liquids/,
  /Deposited copper metal from the copper sulfate/,
  /pH strength alone does not decide/,
  /intact barrier coating \(and the oxide beneath it\)/,
]

async function answerAll(page: import('@playwright/test').Page) {
  for (const label of EXPLAIN_LABELS) {
    await page.getByRole('radio', { name: label }).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
}

async function completeFromRun(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
}

test('Exp4 journey: vigorous bare trial, cross-section, ten-item explanation, lined retry, teacher lesson', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/poly-coat')
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
  // The damaged sample is labelled as a model extension, separate from guide trials.
  await expect(page.getByText(/model extension for exploring barrier breaks/)).toBeVisible()

  // --- Attempt 1: bare aluminium in strong acid (prediction first). ---
  await page.locator('[data-sample-card="bare"]').click()
  await page.locator('[data-env="strongAcid"]').click()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Strong acid', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: 'Vigorous bubbling reaction and possible heat' })).toBeVisible()
  await expect(page.locator('[data-env="strongAcid"][data-sample="bare"][data-vigorous="true"]')).toBeVisible()
  await expect(page.getByText('Recorded trials: 1 of 18')).toBeVisible()
  // Cross-section follows the recorded trial: oxide broken down, no liner on the bare sample.
  await page.getByRole('button', { name: 'Show cross-section' }).click()
  await expect(page.getByTestId('polycoat-cross-section-svg')).toBeVisible()
  await expect(page.locator('.labframe-poly-cross-state')).toContainText('Vigorous bubbling reaction and possible heat (recorded at 1 day simulated time)')
  await completeFromRun(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)
  await nextCondition(page)

  // --- Attempt 2: lined sample in water is shielded. ---
  await page.locator('[data-sample-card="lined"]').click()
  await page.locator('[data-env="water"]').click()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Strong base', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(
    page.getByRole('cell', { name: 'Polymer liner intact — little detectable reaction; the barrier keeps the liquid off the aluminium' }),
  ).toBeVisible()
  await expect(page.locator('[data-env="water"][data-sample="lined"][data-shielded="true"]')).toBeVisible()
  // Panel inspection reads the recorded water evidence per spot.
  await expect(page.locator('[data-inspect="intact"]')).toContainText('Polymer liner intact')
  await expect(page.locator('[data-inspect="scratched"]')).toContainText('Not tested yet')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  // C04: every guide solution needs an observation before the experiment is complete.
  await finishRemaining(page, 'poly-coat', ['cola', 'vinegar', 'strongBase', 'copperSulfateSalt'])
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()

  // Notebook keeps both attempts' evidence.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Vigorous bubbling reaction and possible heat')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Polymer liner intact — little detectable reaction')

  // Teacher workspace (after local PIN setup) lists the sourced Exp4 lesson plan.
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/#/teacher')
  await expect(page.getByRole('heading', { name: 'Set a local teacher PIN' })).toBeVisible()
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
  await expect(page.getByRole('heading', { name: 'No classes yet' })).toBeVisible({ timeout: 30_000 })
  // The lessons section renders inside the has-classes workspace branch.
  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Harbour Year 9')
  await page.getByLabel('Student nicknames or initials').fill('Ama\nKofi')
  await page.getByRole('button', { name: 'Save class' }).click()
  await expect(page.getByRole('status')).toContainText('Harbour Year 9 was saved')
  await expect(page.getByRole('heading', { name: 'Lesson plans' })).toBeVisible()
  await page.getByText(/Poly Coat: aluminium, oxide passivation/).click()
  await expect(page.getByRole('heading', { name: 'Safety notes' })).toBeVisible()
})
