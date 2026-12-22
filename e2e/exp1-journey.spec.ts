// Experiment 1 (Corrosion Exposure) end-to-end learner journey on a real
// build, against the C04 official completion rule: every guide liquid is run
// through the guide's checkpoints — the initial and 5-minute looks (learner
// notes; the guide prints no reference result, so the bench shows none and a
// learner may say they could not tell), then the 15–20-minute look (guide
// example observation). The 24-hour look is optional and is taken once. The
// ACME explanation is answered once for the investigation; the experiment is
// complete only after all four liquids carry their required evidence.
// Chromium-scoped like exp3-journey: the same machine science is covered on
// Firefox/Edge by labframe.spec.ts, and the full condition × look
// derivation matrix is covered by domain tests (src/sim/completion.test.ts).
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

type Page = import('@playwright/test').Page

async function answerAll(page: Page) {
  for (const label of EXPLAIN_LABELS) {
    await page.getByLabel(label).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
}

/** Select a vessel, predict, and run: the trial starts at the initial look. */
async function runLiquid(page: Page, medium: string, predictLabel: string) {
  await page.locator(`[data-medium="${medium}"]`).click()
  await expect(page.getByLabel(predictLabel, { exact: true })).toBeChecked()
  // The guide's checkpoints replace the free simulated clock for Exp1.
  await expect(page.getByRole('button', { name: 'Add 1 day' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel(predictLabel, { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
}

/** Initial and 5-minute notes (no reference shown), then the 15–20-minute look. */
async function earlyLooks(page: Page, medium: string, fiveMinute: 'seen' | 'could-not-tell') {
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: Initial look' })).toBeVisible()
  await expect(page.getByText(/gives no example result for this look/)).toBeVisible()
  await page.getByRole('textbox', { name: /What you noticed at the start/ }).fill('TEST: grey wool sitting in the liquid')
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 5-minute look' })).toBeVisible()
  await expect(page.getByText(/gives no example result for this look/)).toBeVisible()
  await expect(page.locator(`[data-medium="${medium}"][data-recorded="no-reference"]`)).toBeVisible()
  // No guide reading is invented for the early looks.
  await expect(page.getByRole('cell', { name: /^Not yet — this look comes later/ }).first()).toBeVisible()
  if (fiveMinute === 'could-not-tell') {
    await page.getByLabel('I could not tell').check()
  } else {
    await page.getByRole('textbox', { name: /What you noticed at 5 minutes/ }).fill('TEST: a few tiny bubbles')
  }
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()
}

async function nextCondition(page: Page) {
  await page.getByRole('button', { name: 'Test the next condition' }).click()
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeVisible()
}

test('Exp1 journey: all four liquids at both checkpoints, ACME explanation, notebook comparison', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.getByText(/Four identical containers of steel wool/)).toBeVisible()

  // --- Liquid 1: peroxide + salt, including the optional 24-hour look. ---
  await runLiquid(page, 'peroxideSalt', 'Hydrogen peroxide + salt water')
  await earlyLooks(page, 'peroxideSalt', 'seen')
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toBeVisible()
  await page.getByRole('button', { name: 'Move the clock to 24-hour look (optional)' }).click()
  await expect(page.getByRole('cell', { name: 'Darkened/disintegrated wool' })).toBeVisible()
  // Bench: early look fizzes; later look is darkened/disintegrated.
  await page.getByRole('button', { name: 'Early look (15–20 min)' }).click()
  await expect(page.locator('[data-medium="peroxideSalt"][data-bubbles="true"]')).toBeVisible()
  await page.getByRole('button', { name: 'Later look (24 h)' }).click()
  await expect(page.locator('[data-medium="peroxideSalt"][data-darkened="true"]')).toBeVisible()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"]')).toBeVisible()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await page.getByRole('button', { name: 'Show the corrosion cell diagram' }).click()
  await expect(page.getByTestId('corrosion-cell-diagram-svg')).toBeVisible()
  await expect(page.locator('.labframe-diagram-points')).toContainText('Metallic pathway — electrons travel through the steel itself')
  await answerAll(page)
  // One liquid plus the explanation is not the official experiment (C01 → C04).
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)
  await expect(page.locator('.labframe-requirements')).toContainText('Water')
  await expect(page.locator('.labframe-requirements')).toContainText('Salt water')
  await expect(page.locator('.labframe-requirements')).not.toContainText('Hydrogen peroxide + salt water')
  await nextCondition(page)

  // --- Liquid 2: plain water (5-minute look: could not tell). ---
  await runLiquid(page, 'water', 'Water')
  await earlyLooks(page, 'water', 'could-not-tell')
  await expect(page.getByRole('cell', { name: 'Little visible change' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  // The explanation belongs to the investigation; it is not asked again.
  await expect(page.getByRole('button', { name: 'Explain your results' })).toHaveCount(0)
  await nextCondition(page)

  // --- Liquid 3: peroxide alone (clean, never rusty). ---
  await runLiquid(page, 'peroxide', 'Hydrogen peroxide')
  await earlyLooks(page, 'peroxide', 'seen')
  await expect(page.getByRole('cell', { name: /Little\/no visible rust in the guide/ })).toBeVisible()
  await expect(page.locator('[data-medium="peroxide"][data-rust="false"][data-darkened="false"]')).toBeVisible()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await nextCondition(page)

  // --- Liquid 4: salt water (murky early). ---
  await runLiquid(page, 'saltWater', 'Salt water')
  await earlyLooks(page, 'saltWater', 'seen')
  await expect(page.getByRole('cell', { name: 'Some murkiness or small particles' })).toBeVisible()
  await expect(page.locator('.labframe-exp1-list')).toContainText('Salt water — Early look (15–20 min): Some murkiness or small particles')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.labframe-requirements')).toContainText('Every required condition has evidence.')
  await page.getByRole('button', { name: 'Finish the investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText(/^Completed/)).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()

  // The frozen evidence from all four liquids and the learner's notes survive in the notebook.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Extensive visible reaction and disintegration in the example')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Darkened/disintegrated wool')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Some murkiness or small particles')
  await expect(page.locator('.labframe-notebook')).toContainText('could not tell')
})
