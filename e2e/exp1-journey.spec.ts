// Experiment 1 (Corrosion Exposure) end-to-end learner journey on a real
// build: four identical virtual steel-wool containers, the guide's two
// simulated checkpoints (15–20 minutes and 24 hours), a prediction before
// any trial, per-liquid trials compared through the evidence notebook, and
// the ACME explanation. The first attempt runs peroxide+salt at 1 simulated
// hour (early look only — the 24-hour look is honestly unavailable); after
// completing, "Try again" keeps the frozen evidence and a second attempt
// runs plain water at 24 simulated hours.
// Chromium-scoped like exp3-journey: the same machine science is covered on
// Firefox/Edge by labframe.spec.ts (quantitative/qualitative flows), and the
// full guide table × checkpoints are covered by domain tests.
import { expect, test } from './helpers.ts'


test('Exp1 journey: predict, run the early look, complete ACME, then compare water at 24 hours', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  // The identical-containers framing is on the bench, before any choice.
  await expect(page.getByText(/Four identical containers of steel wool/)).toBeVisible()

  // --- Attempt 1: peroxide + salt at 1 simulated hour (early checkpoint). ---
  await page.locator('[data-medium="peroxideSalt"]').click()
  await expect(page.getByLabel('Hydrogen peroxide + salt water', { exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Add 1 hour' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Hydrogen peroxide + salt water', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toBeVisible()
  await expect(page.getByRole('cell', { name: /Not yet — this checkpoint needs more simulated time/ })).toBeVisible()
  // Bench: the run liquid's vessel shows its recorded early look (fizzing reaction);
  // peroxide alone stays clean. Switching to the later look shows nothing recorded there yet.
  await expect(page.locator('[data-medium="peroxideSalt"][data-bubbles="true"]')).toBeVisible()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"][data-darkened="false"]')).toBeVisible()
  await page.getByRole('button', { name: 'Later look (24 h)' }).click()
  await expect(page.locator('[data-medium="peroxideSalt"][data-recorded="none"]')).toBeVisible()

  // --- Observe -> ACME explanation (all six items, correct first try). ---
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await page.getByLabel(/Anode, Cathode, Metallic pathway, Electrolyte/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel(/Both on the wool/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel(/Water and salt water show visible rust/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel(/Dissolved salt adds ions/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel(/Bubbles alone do not prove hydrogen/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel(/Conditions affected visible change/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()

  // --- Attempt 2 (compare): plain water at the 24-hour checkpoint. ---
  await page.getByRole('button', { name: 'Try again (new attempt)' }).click()
  await page.getByRole('button', { name: 'Yes, continue' }).click()
  await page.locator('[data-medium="water"]').click()
  await expect(page.getByLabel('Water', { exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Water', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: 'Little visible change' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Visible rust' })).toBeVisible()
  // Bench at the later look: water rusted, peroxide alone still clean, and the
  // accessible observation list carries both recorded looks in words.
  await expect(page.locator('[data-medium="water"][data-rust="true"]')).toBeVisible()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"]')).toBeVisible()
  await expect(page.locator('.labframe-exp1-list')).toContainText('Water — Early look (15–20 min): Little visible change · Later look (24 h): Visible rust')
  await expect(page.locator('.labframe-exp1-list')).toContainText('Hydrogen peroxide — Not tested yet')

  // The frozen first-attempt evidence survives the retry: the notebook still
  // shows the peroxide+salt early look beside the new water trial. (The
  // Bench/Notebook tab bar is the mobile layout; desktop shows the aside.)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Extensive visible reaction and disintegration in the example')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Visible rust')
})
