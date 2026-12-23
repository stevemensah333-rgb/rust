// Experiment 2 (Mr. Copper and Miss Sulfate) end-to-end learner journey on a
// real build: a magnesium trial (rapid reaction, reddish deposit, bubbles)
// completed through prediction, observation and the full eight-item
// explanation/assessment (oxidation/reduction, blue-fade evidence, aluminium
// passivation versus activity, deposit identity, the Sn/Pb boundary, the
// activity-order sequence, and the not-seawater limit), then a second
// lead trial (little visible change in the guide interval) with the first
// trial's evidence still recorded on the bench. C04: the experiment is
// complete only once all six specimens carry a reading and a learner note.
// Chromium-scoped like exp1-journey: the same machine science is covered on
// Firefox/Edge by labframe.spec.ts, and the full specimen × outcome matrix
// is covered by domain tests.
import { expect, test } from './helpers.ts'
import { nextCondition, recordNotes, runCondition } from './labRun.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /Metals above copper in the activity order/,
  /The specimen metal is oxidised/,
  /The blue is dissolved copper ions/,
  /Activity order is about tendency to react/,
  /The coating is copper metal deposited/,
  /Both sit just above copper/,
]

// C08: lead before tin — the bench cannot separate them, so this order is accepted too.
const ORDER_WANTED: readonly string[] = ['Magnesium', 'Aluminium', 'Zinc', 'Iron (steel)', 'Lead', 'Tin']

/** Move sequence rows until the wanted choice sits at each position, top first. */
async function setSequence(page: import('@playwright/test').Page, wanted: readonly string[]) {
  const rows = page.locator('.labframe-sequence-row')
  for (let i = 0; i < wanted.length; i++) {
    for (let guard = 0; guard < 12; guard++) {
      const texts = await rows.allTextContents()
      const at = texts.findIndex((t) => t.includes(wanted[i]!))
      if (at === i) break
      await page.getByRole('button', { name: new RegExp(`Move “${wanted[i]}” up`) }).click()
    }
  }
}

async function answerAll(page: import('@playwright/test').Page) {
  for (const label of EXPLAIN_LABELS) {
    await page.getByLabel(label).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  // Before the ranking is tried, the bench shows only what was observed — no reference order.
  await expect(page.getByTestId('exp2-observed')).toBeVisible()
  await expect(page.getByRole('heading', { name: /cKit reference order/ })).toHaveCount(0)
  await setSequence(page, ORDER_WANTED)
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.locator('[data-feedback-for="displacement-order"]')).toContainText(
    'The cKit guide’s reference order is Mg, Al, Zn, Fe, Sn, Pb against copper.',
  )
  await expect(page.locator('[data-feedback-for="displacement-order"]')).toContainText('the guide lists tin first')
  // Tried: the reference order now appears, labelled as the guide's.
  await expect(page.getByRole('heading', { name: /cKit reference order in copper sulfate/ })).toBeVisible()
  await expect(page.getByTestId('exp2-observed')).toHaveCount(0)
  await page.getByLabel(/This order ranks metals by displacing copper/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
}


/** Choose a specimen beaker, commit the prediction, and run the trial. */
async function runSpecimen(page: import('@playwright/test').Page, metal: string, metalLabel: RegExp, predictLabel: string) {
  await page.locator(`[data-specimen="${metal}"]`).click()
  await expect(page.getByLabel(metalLabel).first()).toBeChecked()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel(predictLabel, { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
}

test('Exp2 journey: magnesium rapid trial with bubbles, lead little-change trial, eight-item explanation after all six', async ({ page, browserName }) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await expect(page.getByRole('heading', { name: 'Experiment 2: Mr. Copper and Miss Sulfate' })).toBeVisible()
  await expect(page.getByText(/Six metal specimens, each in the same blue solution/)).toBeVisible()

  // --- Attempt 1: magnesium — rapid reaction, reddish deposit, bubbles. ---
  await runSpecimen(page, 'Mg', /Magnesium/, 'A copper coating forms on the specimen')
  await expect(page.getByRole('cell', { name: 'Rapid reaction — reddish copper deposit forms and bubbles rise' })).toBeVisible()
  await expect(page.locator('[data-specimen="Mg"][data-outcome="mg-rapid-deposit-bubbles"][data-bubbles="true"][data-deposit="copper"]')).toBeVisible()
  // Pattern + words, not colour alone: the Mg beaker carries its outcome chips, and the legend explains them.
  const mgBeaker = page.locator('[data-specimen="Mg"]')
  await expect(mgBeaker.getByText('Copper deposit', { exact: true })).toBeVisible()
  await expect(mgBeaker.getByText('Bubbles', { exact: true })).toBeVisible()
  await expect(page.getByText(/Copper deposit — diagonal hatch/)).toBeVisible()
  await expect(page.getByText(/Aluminium oxide film — striped band/)).toBeVisible()
  // V3.1: no reference order and no explanation figure beside the bench before discovery.
  await expect(page.getByRole('heading', { name: /reference order/ })).toHaveCount(0)
  await expect(page.getByText(/Electrons are handed over at the metal surface/)).toHaveCount(0)
  await expect(page.locator('[data-specimen="Pb"][data-outcome="none"]')).toBeVisible()

  await recordNotes(page)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  // C07: the explanation ranks all six metals, so it waits until every metal is observed.
  await expect(page.getByRole('button', { name: 'Explain your results' })).toHaveCount(0)
  await expect(page.getByTestId('explain-locked')).toBeVisible()
  await expect(page.locator('.labframe-requirements')).toContainText('Lead')

  // --- Attempt 2: lead — little visible change; magnesium evidence stays recorded. ---
  await nextCondition(page)
  await runSpecimen(page, 'Pb', /Lead/, 'Little or no visible change')
  await expect(page.getByRole('cell', { name: 'Little visible change in the guide interval' })).toBeVisible()
  await expect(page.locator('[data-specimen="Pb"][data-outcome="pb-little-change"][data-deposit="none"]')).toBeVisible()
  await expect(page.locator('.labframe-exp2-list').getByText(/Rapid reaction — reddish copper deposit forms and bubbles rise/)).toBeVisible()
  await expect(page.locator('[data-specimen="Mg"][data-outcome="mg-rapid-deposit-bubbles"]')).toBeVisible()
  await recordNotes(page)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()

  // --- The remaining specimens, then the explanation opens. ---
  for (const c of ['al', 'zn', 'fe', 'sn']) {
    await expect(page.getByRole('button', { name: 'Explain your results' })).toHaveCount(0)
    await nextCondition(page)
    await runCondition(page, 'mr-copper-miss-sulfate', c)
  }
  // Every metal has evidence; only the explanation is still needed. The six
  // observations sit side by side; the reference order waits for the ranking.
  await expect(page.locator('[data-observed-metal]')).toHaveCount(6)
  await expect(page.getByRole('heading', { name: /reference order/ })).toHaveCount(0)
  await expect(page.locator('.labframe-requirements')).toHaveText(/Answer the explanation questions/)
  await expect(page.locator('.labframe-requirements')).not.toContainText('Lead')
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  // After the ranking: the cKit reference order with the recorded outcomes and the Cu reference.
  await expect(page.getByRole('heading', { name: /cKit reference order in copper sulfate/ })).toBeVisible()
  await expect(page.locator('[data-compare-metal="Mg"]')).toContainText('1. Mg — Magnesium')
  await expect(page.locator('[data-compare-metal="Cu"]')).toContainText('Copper reference — no displacement')
  // Optional redox diagram after discovery: text points, static SVG on toggle.
  await expect(page.getByText(/Electrons are handed over at the metal surface/)).toBeVisible()
  await page.getByRole('button', { name: 'Show the electron handover diagram' }).click()
  await expect(page.getByTestId('exp2-redox-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the electron handover diagram' }).click()
  await expect(page.getByTestId('exp2-redox-diagram-svg')).toHaveCount(0)
})
