// Experiment 1 (Corrosion Exposure) end-to-end learner journey on a real
// build: all four guide liquids are run at the 24-simulated-hour checkpoint
// (which records both checkpoint looks: the 15–20 minute early look and the
// 24-hour later look), compared through the vessel bench and the evidence
// notebook, and each completed attempt answers the full ACME
// explanation/assessment (eight items, including observation-vs-
// interpretation and the fictional-fitting protective choice). The first
// attempt also opens the labelled corrosion-cell diagram.
// Chromium-scoped like exp3-journey: the same machine science is covered on
// Firefox/Edge by labframe.spec.ts, and the full condition × checkpoint
// derivation matrix is covered by domain tests.
import { expect, test } from './helpers.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /Anode, Cathode, Metallic pathway, Electrolyte/,
  /Both on the wool/,
  /salt-water wool turned murky/,
  /Water and salt water show visible rust/,
  /Dissolved salt adds ions/,
  /Bubbles alone do not prove hydrogen/,
  /Keep it as dry as practical/,
  /Conditions affected visible change/,
]

async function answerAll(page: import('@playwright/test').Page) {
  for (const label of EXPLAIN_LABELS) {
    await page.getByLabel(label).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
}

async function completeFromRun(page: import('@playwright/test').Page, withDiagram: boolean) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  if (withDiagram) {
    await page.getByRole('button', { name: 'Show the corrosion cell diagram' }).click()
    await expect(page.getByTestId('corrosion-cell-diagram-svg')).toBeVisible()
    await expect(page.locator('.labframe-diagram-points')).toContainText('Metallic pathway — electrons travel through the steel itself')
  }
  await answerAll(page)
}

async function retry(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Try again (new attempt)' }).click()
  await page.getByRole('button', { name: 'Yes, continue' }).click()
}

/** Select a vessel, set the 24-hour clock, predict, and run. */
async function runAt24h(page: import('@playwright/test').Page, medium: string, predictLabel: string) {
  await page.locator(`[data-medium="${medium}"]`).click()
  await expect(page.getByLabel(predictLabel, { exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel(predictLabel, { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
}

test('Exp1 journey: all four liquids at both checkpoints, ACME explanation, notebook comparison', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.getByText(/Four identical containers of steel wool/)).toBeVisible()

  // --- Attempt 1: peroxide + salt at 24 h (both looks recorded). ---
  await runAt24h(page, 'peroxideSalt', 'Hydrogen peroxide + salt water')
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Darkened/disintegrated wool' })).toBeVisible()
  // Bench: early look fizzes; later look is darkened/disintegrated.
  await page.getByRole('button', { name: 'Early look (15–20 min)' }).click()
  await expect(page.locator('[data-medium="peroxideSalt"][data-bubbles="true"]')).toBeVisible()
  await page.getByRole('button', { name: 'Later look (24 h)' }).click()
  await expect(page.locator('[data-medium="peroxideSalt"][data-darkened="true"]')).toBeVisible()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"]')).toBeVisible()
  await completeFromRun(page, true)
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  await retry(page)

  // --- Attempt 2: plain water at 24 h (early little change -> later rust). ---
  await runAt24h(page, 'water', 'Water')
  await expect(page.getByRole('cell', { name: 'Little visible change' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Visible rust' })).toBeVisible()
  await page.getByRole('button', { name: 'Later look (24 h)' }).click()
  await expect(page.locator('[data-medium="water"][data-rust="true"]')).toBeVisible()
  await completeFromRun(page, false)
  await retry(page)

  // --- Attempt 3: peroxide alone at 24 h (clean at both looks, never rusty). ---
  await runAt24h(page, 'peroxide', 'Hydrogen peroxide')
  await expect(page.getByRole('cell', { name: /Little\/no visible rust in the guide/ })).toBeVisible()
  await expect(page.getByRole('cell', { name: /No visible rust in the guide/ })).toBeVisible()
  await page.getByRole('button', { name: 'Later look (24 h)' }).click()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"][data-darkened="false"]')).toBeVisible()
  await completeFromRun(page, false)
  await retry(page)

  // --- Attempt 4: salt water at 24 h (murky early -> visible rust later). ---
  await runAt24h(page, 'saltWater', 'Salt water')
  await expect(page.getByRole('cell', { name: 'Some murkiness or small particles' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Visible rust' })).toBeVisible()
  await expect(page.locator('.labframe-exp1-list')).toContainText(
    'Salt water — Early look (15–20 min): Some murkiness or small particles · Later look (24 h): Visible rust',
  )
  await expect(page.locator('.labframe-exp1-list')).toContainText('Hydrogen peroxide — Early look (15–20 min): Little/no visible rust in the guide’s example · Later look (24 h): No visible rust in the guide’s example')
  await completeFromRun(page, false)

  // The frozen evidence from all four attempts survives in the notebook.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Extensive visible reaction and disintegration in the example')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Darkened/disintegrated wool')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Some murkiness or small particles')
  await expect(page.locator('.labframe-checkpoints')).toContainText('No visible rust in the guide’s example')
})
