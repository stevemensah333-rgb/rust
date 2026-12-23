// Experiment 6 (Silver Pennies) end-to-end learner journey on a real build:
// a correct-polarity powered trial (zinc anode +, penny cathode −) with a
// bright silver-coloured zinc coating, the full eight-item explanation
// (polarity, cathode deposition, anode oxidation, external drive vs galvanic
// action, the three controls, zinc-not-silver identity, duration limits and
// hydrogen bubbles), then a reversed-polarity retry whose uncoated penny
// contrasts with the first trial's frozen evidence. Chromium-scoped like the
// other full journeys: the polarity/control/duration matrix is covered by
// domain tests and by labframe.spec.ts on every browser.
import { expect, test } from './helpers.ts'
import { recordNotes } from './labRun.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /Zinc is the anode connected to the positive terminal/,
  /Zinc ions gain electrons at the penny surface/,
  /Zinc atoms lose electrons \(oxidation\)/,
  /The external source supplies energy and drives the electron flow/,
]

const EXPLAIN_TAIL_LABELS: readonly RegExp[] = [
  /silver-coloured zinc coating now covers the penny/,
  /prolonged plating can look duller/,
  /Hydrogen bubbles may occur near the cathode/,
]

async function answerAll(page: import('@playwright/test').Page) {
  for (const label of EXPLAIN_LABELS) {
    await page.getByRole('radio', { name: label }).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  // Controls item (choose all that apply): the three arrangements that
  // prevent the intended coating — and not the correct arrangement.
  await page.getByRole('checkbox', { name: /Reversed polarity, so the penny is no longer the cathode/ }).check()
  await page.getByRole('checkbox', { name: /No-power control: the external source is off/ }).check()
  await page.getByRole('checkbox', { name: /Incomplete\/invalid connection/ }).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  for (const label of EXPLAIN_TAIL_LABELS) {
    await page.getByRole('radio', { name: label }).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  // The career card shows after completion with its link line, and can be skipped.
  await expect(page.getByText('You used a powered circuit to coat a penny.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide this card' })).toBeVisible()
}

async function completeFromRun(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
}

async function retry(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Try again (new attempt)' }).click()
  await page.getByRole('button', { name: 'Yes, continue' }).click()
}

test('Exp6 journey: correct polarity plates the penny bright, eight-item explanation, then reversed polarity leaves it uncoated', async ({ page, browserName }) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/silver-pennies')
  await expect(page.getByRole('heading', { name: 'Experiment 6: Silver Pennies' })).toBeVisible()
  await expect(page.getByText(/Close-up virtual plating bench: a copper penny and a zinc electrode/)).toBeVisible()
  await expect(page.getByText(/not instructions for assembling a real battery/)).toBeVisible()

  // --- Attempt 1: correct polarity, standard powered run — bright zinc coating. ---
  await page.getByLabel('Correct polarity — zinc anode (+), penny cathode (−)', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run \(1 hour\)/ }).click()
  const bench = page.getByTestId('silver-pennies-bench')
  await expect(bench).toHaveAttribute('data-mode', 'correct')
  await expect(bench).toHaveAttribute('data-duration-band', 'standard')
  // Preview only: no coating is drawn before a trial records one.
  await expect(bench).toHaveAttribute('data-appearance', 'none')
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')
  await expect(bench).toHaveAttribute('data-coating', 'bright')
  await expect(bench).toHaveAttribute('data-bubbles', 'may-occur')
  await expect(bench).toHaveAttribute('data-coverage', 'broad')
  await expect(page.getByTestId('silver-penny-closeup')).toHaveAttribute('data-coverage', 'broad')
  await expect(bench.getByText('Zinc coating — bright', { exact: true })).toBeVisible()
  await expect(bench.getByText('Hydrogen bubbles may occur', { exact: true })).toBeVisible()
  await expect(bench.getByText(/coating is zinc metal and the penny underneath remains copper/)).toBeVisible()
  await expect(page.getByRole('cell', { name: /Silver-coloured zinc coating on the copper penny/ }).first()).toBeVisible()
  // A12: the plating mechanism is the explanation, so it is not beside the bench yet.
  await expect(page.getByText(/unlike a spontaneous galvanic cell/)).toHaveCount(0)

  // C04: the correct-wiring trial needs the learner's own note on the penny; the controls are optional.
  await recordNotes(page)
  await completeFromRun(page)
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  // After the explanation: plating diagram points, static SVG on toggle.
  await expect(page.getByText(/unlike a spontaneous galvanic cell/)).toBeVisible()
  await page.getByRole('button', { name: 'Show the plating diagram' }).click()
  await expect(page.getByTestId('exp6-plating-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the plating diagram' }).click()
  await expect(page.getByTestId('exp6-plating-diagram-svg')).toHaveCount(0)

  // --- Attempt 2: reversed polarity — the penny is the anode, so no intended coating. ---
  await retry(page)
  await page.getByLabel('Reversed polarity — penny anode (+), zinc cathode (−)', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run \(1 hour\)/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-mode', 'reversed')
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-reversed')
  await expect(bench).toHaveAttribute('data-coating', 'none')
  await expect(page.getByRole('cell', { name: /No intended zinc coating on the penny — reversed polarity/ })).toBeVisible()
  // Attempt 1's bright coating stays recorded in the comparison cards and list.
  await expect(bench.locator('[data-latest-mode="correct"]')).toContainText('hydrogen bubbles may occur')
  await expect(bench.locator('[data-recorded-code="silver-penny-standard-bright"]')).toBeVisible()
  await expect(bench.locator('[data-recorded-code="silver-penny-reversed"]')).toBeVisible()
})
