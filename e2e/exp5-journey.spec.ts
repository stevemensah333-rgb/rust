// Experiment 5 (Quick Silver) end-to-end learner journey on a real build:
// the guide contact arrangement (aluminium touching tarnished silver in the
// electrolyte) lifts the dark tarnish and darkens the aluminium, the
// five-item explanation (touching path, tarnish reduction, aluminium
// oxidation, noncontact control, responsible limits), then a noncontact
// retry whose still-tarnished silver contrasts with the first trial's
// frozen evidence. Chromium-scoped like the other full journeys: the
// arrangement/control matrix is covered by domain tests and labframe.spec.ts
// on every browser.
import { expect, test } from './helpers.ts'
import { nextCondition, recordNotes, openSimpleVersion } from './labRun.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /Touching completes an electrical path/,
  /silver compound \(mainly silver sulfide\) gains electrons/,
  /Aluminium atoms give up electrons/,
  /same electrolyte and soak but no touching path/,
  /need professional assessment/,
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

test('Exp5 journey: contact lifts tarnish and darkens aluminium, five-item explanation, then noncontact control stays tarnished', async ({ page, browserName }) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/quick-silver')
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment 5: Quick Silver' })).toBeVisible()
  await expect(page.getByText(/Virtual Quick Silver bench: a tarnished silver item/)).toBeVisible()
  await expect(page.getByText(/not a cleaning recipe/)).toBeVisible()

  // --- Attempt 1: guide contact arrangement, standard virtual soak. ---
  await page.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  const bench = page.getByTestId('quick-silver-bench')
  await expect(bench).toHaveAttribute('data-arrangement', 'contact')
  await expect(bench).toHaveAttribute('data-duration-band', 'standard')
  await expect(bench).toHaveAttribute('data-appearance', 'none')
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/Path complete/)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-lifted-bright')
  await expect(bench).toHaveAttribute('data-tarnish', 'lifted')
  await expect(bench).toHaveAttribute('data-aluminium', 'darkened')
  await expect(bench.locator('[data-chip="tarnish-lifted"]')).toBeVisible()
  await expect(bench.locator('[data-chip="aluminium-darkened"]')).toBeVisible()
  await expect(bench.getByTestId('quick-electron-path')).toBeVisible()
  await expect(bench.locator('[data-quick-comparison]')).toHaveCount(0)
  await expect(page.getByTestId('quick-aluminium-closeup')).toHaveAttribute('data-aluminium', 'darkened')
  await expect(page.getByRole('cell', { name: /Tarnish much less visible/ }).first()).toBeVisible()
  // A13: the mechanism diagram waits for Explain — nothing explained while observing.
  await expect(page.getByText(/No scrubbing and no removal of bulk silver/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Show the Quick Silver diagram' })).toHaveCount(0)

  await recordNotes(page)
  await completeFromRun(page)
  // After the explanation: diagram points, static SVG on toggle.
  await expect(page.getByText(/No scrubbing and no removal of bulk silver/)).toBeVisible()
  await page.getByRole('button', { name: 'Show the Quick Silver diagram' }).click()
  await expect(page.getByTestId('quick-silver-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the Quick Silver diagram' }).click()
  await expect(page.getByTestId('quick-silver-diagram-svg')).toHaveCount(0)
  // C04: the guide's noncontact control is required too.
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)
  await expect(page.locator('.labframe-requirements')).toContainText('Aluminium not touching (control)')

  // --- Attempt 2: noncontact control — tarnish stays. ---
  await nextCondition(page)
  await page.getByLabel('Noncontact control — aluminium in the same electrolyte, not touching', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No — the tarnish should stay with this arrangement', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-arrangement', 'noncontact')
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-noncontact')
  await expect(bench).toHaveAttribute('data-tarnish', 'strong')
  await expect(bench).toHaveAttribute('data-aluminium', 'bright')
  await expect(page.getByRole('cell', { name: /Tarnish remains — aluminium nearby but not touching/ })).toBeVisible()
  // Attempt 1's lifted-bright outcome stays recorded in the comparison cards and list.
  await expect(bench.locator('[data-latest-arrangement="contact"]')).toContainText('Tarnish much less visible')
  await expect(bench.getByTestId('quick-electron-path')).toHaveCount(0)
  await expect(bench.locator('[data-quick-comparison="lift-vs-stay"]')).toContainText(/touching path, with electrolyte, made the difference/)
  await expect(bench.locator('[data-recorded-code="quick-silver-lifted-bright"]')).toBeVisible()
  await expect(bench.locator('[data-recorded-code="quick-silver-noncontact"]')).toBeVisible()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Finish the investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
})
