import AxeBuilder from '@axe-core/playwright'
// The shared experiment lab frame in a real browser: empty state and invalid
// advance, a valid setup→predict→run→observe→explain→complete flow on
// Experiment 3, keyboard-only interaction, mobile Bench/Notebook tabs,
// undo, the reset confirmation, and resume after reload. All controls are
// HTML; the bench drawings are decoration.
import { expect, test, waitForServiceWorker } from './helpers.ts'
import { finishRemaining, nextCondition, recordNotes, runCondition, openOneCupBench } from './labRun.ts'

const EXP3 = '#/experiment/fruit-juice-objective'

/** The fieldset for one apparatus variable, by its legend text. */
const fieldset = (page: import('@playwright/test').Page, legend: string) =>
  page.locator('fieldset.labframe-var').filter({ hasText: legend })

async function setUpExp3(page: import('@playwright/test').Page) {
  await fieldset(page, 'Sample strip').getByLabel(/steel \(iron\)/i).check()
  await page.getByLabel(/both meter clips attached/i).check()
  await fieldset(page, 'Lead arrangement').getByLabel(/guide setup/i).check()
}

/** One full fruit-cell trial from an empty setup, ending back at an empty setup via Start over. */
async function runFruitCase(
  page: import('@playwright/test').Page,
  opts: { sample: RegExp; clips: boolean; orientation: RegExp; cell: string | RegExp; roles?: string; announce?: string },
) {
  await fieldset(page, 'Sample strip').getByLabel(opts.sample).check()
  const clipsBox = page.getByLabel(/both meter clips attached/i)
  if (opts.clips) {
    await clipsBox.check()
  } else {
    // An explicit "clips released" (false), not merely unset: check then uncheck.
    await clipsBox.check()
    await clipsBox.uncheck()
  }
  await fieldset(page, 'Lead arrangement').getByLabel(opts.orientation).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByText(/Completed trial: attempt \d+/)).toBeVisible()
  await expect(page.getByRole('cell', { name: opts.cell }).first()).toBeVisible()
  if (opts.roles) await expect(page.getByRole('cell', { name: opts.roles })).toBeVisible()
  if (opts.announce) await expect(page.locator('.labframe-feedback')).toContainText(opts.announce)
  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Yes, continue' }).click()
  await expect(page.getByText('The bench is empty.')).toBeVisible()
}

test('empty state: empty bench, still-needed list, and Continue explains why it cannot advance', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await expect(page.getByText('The bench is empty.')).toBeVisible()
  await expect(page.locator('.labframe-needed')).toContainText('Still needed: Sample strip, Both meter clips attached, Lead arrangement.')
  // The evidence drawer starts closed while empty, so the bench is unobstructed; it opens on demand.
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeHidden()
  const drawer = page.getByRole('button', { name: 'Show evidence', exact: true })
  await expect(drawer).toHaveAttribute('aria-expanded', 'false')
  await drawer.click()
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeVisible()
  await page.getByRole('button', { name: 'Hide evidence' }).click()
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeHidden()
  // Sources and model limits live in one closed section, never beside the bench by default.
  await expect(page.getByText('Where this comes from')).toBeHidden()
  await page.getByText('About this investigation').click()
  await expect(page.getByText('Where this comes from')).toBeVisible()

  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Still needed:')
  // Still on the setup stage: the same button is still there.
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeVisible()
})

test('valid flow: apparatus, prediction, trial readings, explanation, completion — and resume after reload', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  // A08: a short shipyard briefing comes first; it names no result.
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible()
  await expect(page.locator('.labframe-briefing')).toContainText('What happens when two different metals share one liquid?')
  await setUpExp3(page)
  // Fruit-cell readings never depend on time, so no clock or time steppers are offered.
  await expect(page.getByRole('button', { name: 'Add 1 hour' })).toHaveCount(0)
  await expect(page.locator('.labframe-bench-clock')).toHaveCount(0)

  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Choose a prediction first.')

  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  // The meter change is announced as well as shown: steel against copper reads the guide's +0.550 V.
  await expect(page.locator('.labframe-feedback')).toContainText('Meter reading: +0.55 volts.')
  // Domain readings in the evidence table: guide value 0.55 V, steel is the anode.
  await expect(page.getByText(/Evidence from the completed trial/)).toBeVisible()
  await expect(page.getByText(/Completed trial: attempt 1/)).toBeVisible()
  await expect(page.getByRole('cell', { name: '0.55' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'V', exact: true }).first()).toBeVisible()
  await expect(page.getByRole('cell', { name: 'steel' })).toBeVisible()
  // Optional reflection (unscored) can be written during observation.
  await page.getByLabel(/Your reflection/).fill('The steel side surprised me — it gave up electrons.')
  // Evidence notebook (drawer on wide screens, opened on demand) froze the trial.
  await page.getByRole('button', { name: 'Show evidence (1)' }).click()
  await expect(page.getByText(/Trial evidence · Attempt 1/)).toBeVisible()
  await expect(page.getByText(/Trial evidence · Attempt 1 · Simulated time/)).toHaveCount(0)
  // The briefing is for a first-time start only.
  await expect(page.locator('.labframe-briefing')).toHaveCount(0)

  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  // The explanation starts from the collected evidence of the completed trial.
  await expect(page.getByText('Your collected evidence')).toBeVisible()
  await expect(page.locator('.labframe-recap')).toContainText('0.55 V')
  await expect(page.locator('.labframe-recap')).toContainText('steel')
  // Optional circuit diagram: the text equivalent is always there; the picture toggles.
  await expect(page.locator('.labframe-diagram-points')).toContainText(/charge moves through the liquid as ions/i)
  await expect(page.getByTestId('fruit-cell-diagram-svg')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show the circuit diagram' }).click()
  await expect(page.getByTestId('fruit-cell-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the circuit diagram' }).click()
  await expect(page.getByTestId('fruit-cell-diagram-svg')).toHaveCount(0)

  await page.getByLabel(/juice creates voltage by itself/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/Hint:/)).toBeVisible()
  await expect(page.getByText(/copper against copper would still read a voltage/)).toBeVisible()

  await page.getByLabel(/different potentials, so a voltage appears/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Pathways item: a wrong pick gets feedback naming that specific misconception, then retry succeeds.
  await page.getByLabel(/Electrons swim through the juice/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/Electrons cannot travel through the juice/)).toBeVisible()
  await expect(page.getByText(/Not correct — try again/)).toBeVisible()
  await page.getByLabel(/Electrons travel through the metal wire/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByLabel('From the anode to the cathode.').check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Sequence item: the presented order (cathode first) is wrong, with feedback.
  await expect(page.getByText(/Put them in order/)).toBeVisible()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/Not quite — electrons start at the anode/)).toBeVisible()
  await expect(page.getByText(/Not correct — try again/)).toBeVisible()
  await page.getByRole('button', { name: /Move “The anode metal gives up electrons” up/ }).click()
  await page.getByRole('button', { name: /Move “Electrons arrive at the cathode” down/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Lead orientation: swapping clips flips the sign, not the anode.
  await page.getByLabel(/reading changes sign, but the sample strip is still the anode/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Glass control: no complete circuit, so no meaningful reading (not a zero).
  await page.getByLabel(/No complete circuit — so no meaningful reading/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Open-circuit voltage vs current: the meter reads a potential difference with essentially no current.
  await page.getByLabel(/Essentially no current flows/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // Transfer: zinc sacrifices itself at the shipyard; fruit-cell values are never ship values.
  await page.getByLabel(/zinc corrodes sacrificially/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // C04: one pair plus the explanation is not the official experiment — the
  // other five guide pairs and the glass control still need evidence.
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)
  await expect(page.locator('.labframe-requirements')).toContainText('Copper and glass rod (control)')
  await expect(page.locator('.labframe-requirements')).not.toContainText('Copper and iron')
  await finishRemaining(page, 'fruit-juice-objective', ['mg', 'al', 'zn', 'sn', 'pb', 'glass'])
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  await expect(page.getByText('Completed — every explanation answer right first time')).toHaveCount(0)

  // Autosave is queued async; reload only once the completion checkpoint is
  // durably stored, or the reload can race the write and lose the session.
  await expect.poll(async () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      try {
        return await new Promise<string | null>((resolve, reject) => {
          const req = db.transaction('meta', 'readonly').objectStore('meta').get('experimentSession:explore:fruit-juice-objective')
          req.onsuccess = () => resolve((req.result as { value?: { state?: { phase?: string } } } | undefined)?.value?.state?.phase ?? null)
          req.onerror = () => reject(req.error)
        })
      } finally {
        db.close()
      }
    }),
  ).toBe('complete')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
})

test('A08: the fruit-cell controls sit with the bench, are offered once, and say clips-off is no reading', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto(EXP3)
    const controls = page.locator('.labframe-bench').getByTestId('fruit-cell-controls')
    await expect(controls).toBeVisible()
    // Each choice appears once on the page: the set-up panel does not repeat it.
    await expect(page.locator('fieldset.labframe-var').filter({ has: page.locator('legend', { hasText: /^Sample strip$/ }) })).toHaveCount(1)
    await expect(page.getByLabel(/both meter clips attached/i)).toHaveCount(1)
    await expect(controls.locator('[data-strip]')).toHaveCount(8)
    // The second size resumes the same saved attempt: release the clips first.
    const clipsBox = page.getByLabel(/both meter clips attached/i)
    if (await clipsBox.isChecked()) await clipsBox.uncheck()
    // Clips off reads as no reading, never as zero; clips on as connected.
    await expect(controls).toContainText('Clips off: the meter shows no reading. That is not the same as 0 volts.')
    await page.getByLabel(/both meter clips attached/i).check()
    await expect(controls).toContainText('Clips on: the meter is connected')
    // No reading or expected value is shown before a trial runs.
    await expect(page.getByText(/Meter reading:/)).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
  // The controls leave with the set-up stage.
  await page.goto(EXP3)
  await setUpExp3(page)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByTestId('fruit-cell-controls')).toHaveCount(0)
})

test('keyboard: radios and buttons work with focus + Space/Enter, no pointer needed', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  const steel = fieldset(page, 'Sample strip').getByLabel(/steel \(iron\)/i)
  await steel.focus()
  await page.keyboard.press('Space')
  await expect(steel).toBeChecked()

  const cont = page.getByRole('button', { name: 'Continue to prediction' })
  await cont.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.labframe-feedback')).toContainText('Still needed:')
})

test('mobile: Bench/Notebook tabs switch panels, and guide steel-wool observations appear at the checkpoints', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notebook', exact: true })).toBeVisible()
  // A09: the Rusting Pier briefing comes first, and there is no look switch
  // until a later look is recorded (nothing to compare yet).
  await expect(page.locator('.labframe-briefing')).toContainText('harbour pier')
  await expect(page.getByRole('group', { name: /look/i }).getByRole('button', { name: 'Later look (24 h)' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeHidden()

  await page.getByRole('button', { name: 'Bench', exact: true }).click()
  await openOneCupBench(page)
  await page.locator('[data-medium="peroxideSalt"]').click()
  await expect(page.getByLabel('Hydrogen peroxide + salt', { exact: true })).toBeChecked()
  // The guide's checkpoints are stepped after the trial starts (no free clock in setup).
  await expect(page.getByRole('button', { name: 'Add 1 hour' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Hydrogen peroxide + salt', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: Initial look' })).toBeVisible()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  // At the 15–20-minute look the learner's note comes first (rules version 2):
  // the guide example is held back until it is recorded.
  await expect(page.getByRole('cell', { name: 'Write your 15–20-minute note first. Then the guide example appears.' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toHaveCount(0)
  // The lab notebook holds it back too.
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Write your 15–20-minute note first.')
  await expect(page.locator('.labframe-checkpoints')).not.toContainText('Extensive visible reaction')
  await page.getByRole('button', { name: 'Bench', exact: true }).click()
  const note = page.getByRole('textbox', { name: /What you noticed at 15–20 minutes/ })
  await note.fill('TEST: orange and fizzing')
  // Typing is not enough: the example waits for "Show the guide example", which locks the note.
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toHaveCount(0)
  await note.press('Enter')
  await expect(page.locator('.labframe-guide-example')).toBeFocused()
  await expect(page.locator('.labframe-guide-example')).toContainText('Extensive visible reaction and disintegration in the example')
  await expect(note).not.toBeEditable()
  await expect(note).toHaveValue('TEST: orange and fizzing')
  await expect(page.getByText('You have seen the guide example, so this note is locked.')).toBeVisible()
  // Then the guide's extensive reaction shows, while the 24-hour look is
  // honestly unavailable (not yet) — never a zero, never a rate.
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration in the example' })).toBeVisible()
  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.locator('.labframe-checkpoints')).toContainText('Extensive visible reaction and disintegration in the example')
  await page.getByRole('button', { name: 'Bench', exact: true }).click()
  await expect(page.getByRole('cell', { name: /Not yet — this look comes later/ })).toBeVisible()
})

test('undo removes the last apparatus choice; reset needs confirmation and cancel keeps the session', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  const steel = fieldset(page, 'Sample strip').getByLabel(/steel \(iron\)/i)
  await steel.check()
  await expect(steel).toBeChecked()
  await page.getByRole('button', { name: 'Undo last change' }).click()
  await expect(steel).not.toBeChecked()

  await steel.check()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByRole('heading', { name: 'Start this experiment over?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keep working' })).toBeFocused()
  await page.getByRole('button', { name: 'Keep working' }).click()
  await expect(steel).toBeChecked()

  await page.getByRole('button', { name: 'Start over' }).click()
  await page.getByRole('button', { name: 'Yes, continue' }).click()
  await expect(steel).not.toBeChecked()
  await expect(page.getByText('The bench is empty.')).toBeVisible()
})

test('poly-coat: bare sample in strong acid reacts vigorously; liner comparison recorded', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 844 })
  await page.goto('#/experiment/poly-coat')
  await expect(page.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
  // A10: a market briefing first; no layer explanation, cross-section or
  // panel inspection before any trial is recorded.
  await expect(page.locator('.labframe-briefing')).toContainText('aluminium cans')
  await expect(page.locator('.labframe-poly-cross')).toHaveCount(0)
  await expect(page.locator('[data-inspect]')).toHaveCount(0)
  await expect(page.getByText(/thin natural film the aluminium grows itself/)).toHaveCount(0)
  // Select the bare control via its sample card, strong acid via its vessel.
  await page.locator('[data-sample-card="bare"]').click()
  await expect(page.getByLabel('Bare aluminium (liner removed)', { exact: true })).toBeChecked()
  await page.locator('[data-env="strongAcid"]').click()
  await expect(page.getByLabel('Strong acid', { exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Add 1 day' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  await page.getByLabel('Strong acid', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: 'Vigorous bubbling reaction and possible heat' })).toBeVisible()
  // The bench vessel records the vigorous bare trial; the list keeps lined unrecorded for that environment.
  await expect(page.locator('[data-env="strongAcid"][data-sample="bare"][data-vigorous="true"]')).toBeVisible()
  await expect(page.locator('.labframe-exp1-list')).toContainText('Strong acid — With liner: Not recorded yet · Bare: Vigorous bubbling reaction and possible heat (recorded at 1 day simulated time)')
  await expect(page.getByText('Recorded trials: 1 of 18')).toBeVisible()
  // Cross-section: HTML legend carries each layer's function; the SVG follows the recorded trial.
  await page.getByRole('button', { name: 'Show cross-section' }).click()
  await expect(page.getByTestId('polycoat-cross-section-svg')).toBeVisible()
  await expect(page.locator('.labframe-poly-cross-state')).toContainText('Vigorous bubbling reaction and possible heat (recorded at 1 day simulated time)')
  // The layer notes explain the outcome, so they wait for the Explain stage.
  await expect(page.getByText(/thin natural film the aluminium grows itself/)).toHaveCount(0)
  // No water result yet: the panel inspection (application) stays hidden.
  await expect(page.locator('[data-inspect]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await expect(page.getByText(/thin natural film the aluminium grows itself/)).toBeVisible()
})

test('qualitative readings show words, not derivation codes', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  // The specimen radio is visually hidden inside its beaker label (Exp1 pattern): click the beaker.
  await page.locator('[data-specimen="Fe"]').click()
  await expect(page.getByLabel(/Fe — Steel/)).toBeChecked()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel(/copper coating forms on the specimen/i).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: /Reddish copper deposit forms — deposited copper, not rust/ })).toBeVisible()
  await expect(page.getByText(/fe-red-copper-deposit/)).toHaveCount(0)
  // The beaker tags it as patterned copper deposit — words and hatch, never rust flecks.
  const feBeaker = page.locator('[data-specimen="Fe"][data-deposit="copper"]')
  await expect(feBeaker).toBeVisible()
  await expect(feBeaker.getByText('Copper deposit', { exact: true })).toBeVisible()
})

test('A11: Exp2 opens as a mystery blue solution with no reference order, explanation or ranked beakers', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await expect(page.locator('.labframe-briefing')).toContainText('mystery blue solution')
  await expect(page.getByText(/reference order/)).toHaveCount(0)
  await expect(page.locator('[data-compare-metal]')).toHaveCount(0)
  await expect(page.getByText(/Electrons are handed over|starts late \(passivation\)/)).toHaveCount(0)
  // Beakers sit alphabetically by name, never in activity order.
  const order = await page.locator('[data-specimen]').evaluateAll((els) => els.map((e) => e.getAttribute('data-specimen')))
  expect(order).toEqual(['Al', 'Fe', 'Pb', 'Mg', 'Sn', 'Zn'])
})

test('Exp2 bench: aluminium starts behind its oxide film, then deposits as the blue fades', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  const beaker = page.locator('[data-specimen="Al"]')
  await expect(beaker).toHaveAttribute('data-film', 'intact')
  await beaker.click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A copper coating forms on the specimen', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(beaker).toHaveAttribute('data-film', 'breached')
  await expect(beaker).toHaveAttribute('data-blue-faded', 'true')
  await expect(beaker.getByText('Blue fading', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: /Delayed start behind the oxide film, then copper deposits and the blue fades/ })).toBeVisible()
  // The oxide-film explanation waits for the Explain stage (no answer beside the bench).
  await expect(page.getByText(/starts late \(passivation\)/)).toHaveCount(0)
  await recordNotes(page)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  // C07: the explanation (and its ranking item) opens only after all six metals.
  await expect(page.getByRole('button', { name: 'Explain your results' })).toHaveCount(0)
  await expect(page.getByTestId('explain-locked')).toBeVisible()
  for (const c of ['fe', 'pb', 'mg', 'sn', 'zn']) {
    await nextCondition(page)
    await runCondition(page, 'mr-copper-miss-sulfate', c)
  }
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await expect(page.getByText(/starts late \(passivation\)/)).toBeVisible()
  await page.getByRole('button', { name: 'Show the oxide film schematic' }).click()
  await expect(page.getByTestId('exp2-oxide-schematic-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the oxide film schematic' }).click()
  await expect(page.getByTestId('exp2-oxide-schematic-svg')).toHaveCount(0)
})

test('Exp2 bench: zinc draws the dark copper deposit, tin only clouds — subtle stays subtle', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await page.locator('[data-specimen="Zn"]').click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A copper coating forms on the specimen', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  const zn = page.locator('[data-specimen="Zn"]')
  await expect(zn).toHaveAttribute('data-deposit', 'copperDark')
  await expect(zn.getByText('Dark copper deposit', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: /Dark\/reddish copper deposit forms on the specimen/ })).toBeVisible()
})

test('Exp2 bench: tin shows a slow cloudy change with no deposit drawn', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await page.locator('[data-specimen="Sn"]').click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Only a slow, subtle change', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  const sn = page.locator('[data-specimen="Sn"]')
  await expect(sn).toHaveAttribute('data-cloudy', 'true')
  await expect(sn).toHaveAttribute('data-deposit', 'none')
  await expect(sn.getByText('Cloudy solution', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: /Slow, subtle change — the solution turns cloudy/ })).toBeVisible()
})

test('Exp6 bench: correct polarity plates bright; prolonged run looks duller, never a thickness', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await page.getByLabel('Correct polarity — zinc anode (+), penny cathode (−)', { exact: true }).check()
  await page.getByRole('button', { name: /Prolonged powered run/ }).click()
  await expect(bench).toHaveAttribute('data-duration-band', 'prolonged')
  await expect(bench.getByText(/not coating-thickness measurements/)).toBeVisible()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-prolonged-duller')
  await expect(bench).toHaveAttribute('data-coating', 'duller')
  await expect(bench.getByText('Zinc coating — duller', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: /looking duller after prolonged plating/ })).toBeVisible()
  await expect(page.getByText(/silver-penny-prolonged-duller/)).toHaveCount(0)
})

test('Exp6 bench: reversed polarity swaps roles and leaves the penny uncoated', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await page.getByLabel('Reversed polarity — penny anode (+), zinc cathode (−)', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await expect(bench.getByText(/Copper penny: anode \(\+\)\. Zinc electrode: cathode \(−\)/)).toBeVisible()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-reversed')
  await expect(bench).toHaveAttribute('data-coating', 'none')
  await expect(page.getByRole('cell', { name: /No intended zinc coating on the penny — reversed polarity/ })).toBeVisible()
})

test('Exp6 bench: no-power control leaves the penny uncoated', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await page.getByLabel('No power — external source off', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-no-power')
  await expect(bench).toHaveAttribute('data-coating', 'none')
  await expect(page.getByRole('cell', { name: /No intended zinc coating on the penny — external power off/ })).toBeVisible()
})

test('Exp6 bench: incomplete circuit leaves the penny uncoated', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await page.getByLabel('Incomplete circuit — a lead is missing (virtual)', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await expect(bench.getByText(/circuit incomplete/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-disconnected')
  await expect(bench).toHaveAttribute('data-coating', 'none')
  await expect(page.getByRole('cell', { name: /No intended zinc coating on the penny — circuit incomplete/ })).toBeVisible()
})


test('Exp6 close-up bench: keyboard lead placement, electrode taps, invalid feedback, broad coating', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await expect(bench).toHaveAttribute('data-feedback', 'unset')
  await expect(bench.locator('.labframe-silver-feedback')).toContainText('Connect both leads')

  // Keyboard-only lead placement: focus each radio target and press Space.
  const positiveZinc = page.getByLabel('Positive lead to zinc electrode', { exact: true })
  await positiveZinc.focus()
  await page.keyboard.press('Space')
  await expect(positiveZinc).toBeChecked()
  const negativePenny = page.getByLabel('Negative lead to copper penny', { exact: true })
  await negativePenny.focus()
  await page.keyboard.press('Space')
  await expect(negativePenny).toBeChecked()
  // Leads connected but the source is still off: the no-power control.
  await expect(bench).toHaveAttribute('data-feedback', 'no-power')
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/Source off: connected leads alone do not drive plating/)

  const source = page.getByLabel('External battery on', { exact: true })
  await source.focus()
  await page.keyboard.press('Space')
  await expect(source).toBeChecked()
  await expect(bench).toHaveAttribute('data-mode', 'correct')
  await expect(bench).toHaveAttribute('data-feedback', 'correct')

  // Tap the zinc electrode: the most recent (negative) lead moves there too,
  // so both leads share one electrode — invalid, with the reason announced.
  await page.getByRole('button', { name: 'Zinc electrode — connect the selected lead here' }).click()
  await expect(bench).toHaveAttribute('data-mode', 'disconnected')
  await expect(bench).toHaveAttribute('data-feedback', 'incomplete-same-electrode')
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/both leads are on the same electrode/)

  // Keyboard-focus the penny electrode and press Enter to move the negative lead back.
  const pennyTap = page.getByRole('button', { name: 'Copper penny — connect the selected lead here' })
  await pennyTap.focus()
  await page.keyboard.press('Enter')
  await expect(bench).toHaveAttribute('data-mode', 'correct')
  await expect(bench).toHaveAttribute('data-feedback', 'correct')

  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')
  await expect(bench).toHaveAttribute('data-coating', 'bright')
  await expect(bench).toHaveAttribute('data-coverage', 'broad')
  await expect(page.getByTestId('silver-penny-closeup')).toHaveAttribute('data-coverage', 'broad')
  await expect(page.getByTestId('silver-penny-closeup')).toHaveAttribute('data-coating', 'bright')
  // Setup controls retire after the run; the recorded coating stays as evidence.
  await expect(page.getByLabel('Positive lead to zinc electrode', { exact: true })).toHaveCount(0)
})

test('Exp6 close-up bench: missing-lead feedback, then a brief correct run draws patchy zinc', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await page.getByLabel('External battery on', { exact: true }).check()
  await page.getByLabel('Positive lead to zinc electrode', { exact: true }).check()
  await expect(bench).toHaveAttribute('data-feedback', 'incomplete-missing')
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/a lead is unconnected/)

  await page.getByLabel('Negative lead to copper penny', { exact: true }).check()
  await expect(bench).toHaveAttribute('data-feedback', 'correct')
  await page.getByRole('button', { name: /Short powered run/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-brief-bright')
  await expect(bench).toHaveAttribute('data-coating', 'bright')
  await expect(bench).toHaveAttribute('data-coverage', 'patchy')
  await expect(page.getByTestId('silver-penny-closeup')).toHaveAttribute('data-coverage', 'patchy')
  await expect(bench.locator('.labframe-silver-closeup').first()).toContainText(/patchy zinc/)
})

test('Exp6 close-up bench: forced 2D tier with WebGL unavailable renders the same recorded outcome', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('rust-coast:render-quality:v1', '2d')
    } catch {
      // Storage-blocked fallback is covered elsewhere; the probe below still applies.
    }
  })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (String(type).includes('webgl')) return null
      return original.call(this, type, ...(rest as []))
    } as typeof HTMLCanvasElement.prototype.getContext
  })
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  const bench = page.getByTestId('silver-pennies-bench')
  await expect(bench).toHaveAttribute('data-presentation', 'static')
  await expect(page.getByTestId('silver-pennies-scene-svg')).toBeVisible()
  await page.getByLabel('Correct polarity — zinc anode (+), penny cathode (−)', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')
  await expect(bench).toHaveAttribute('data-coating', 'bright')
  await expect(bench).toHaveAttribute('data-coverage', 'broad')
  await expect(bench.getByText(/same recorded domain outcome appears with or without WebGL/)).toBeVisible()
})

test('Exp6 close-up bench: works offline and resumes the recorded coating after reload', async ({ page, context }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/silver-pennies')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.reload()
  const bench = page.getByTestId('silver-pennies-bench')
  await expect(bench).toBeVisible()

  await page.getByLabel('Positive lead to zinc electrode', { exact: true }).check()
  await page.getByLabel('Negative lead to copper penny', { exact: true }).check()
  await page.getByLabel('External battery on', { exact: true }).check()
  await page.getByRole('button', { name: /Standard powered run/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')

  // Wait until the autosave durably holds the observed trial, then reload offline.
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const open = indexedDB.open('rust-coast')
            open.onsuccess = () => resolve(open.result)
            open.onerror = () => reject(open.error)
          })
          try {
            return await new Promise<string | null>((resolve, reject) => {
              const req = db.transaction('meta', 'readonly').objectStore('meta').get('experimentSession:explore:silver-pennies')
              req.onsuccess = () =>
                resolve(
                  String(
                    (req.result as { value?: { state?: { checkpoints?: { kind?: string }[] } } } | undefined)?.value?.state?.checkpoints?.some(
                      (cp) => cp.kind === 'trial',
                    ) ?? false,
                  ),
                )
              req.onerror = () => reject(req.error)
            })
          } finally {
            db.close()
          }
        }),
      { timeout: 15_000 },
    )
    .toBe('true')

  await page.reload()
  await expect(page.getByTestId('silver-pennies-bench')).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')
  await expect(page.getByTestId('silver-pennies-bench')).toHaveAttribute('data-coating', 'bright')
  await expect(page.getByTestId('silver-penny-closeup')).toHaveAttribute('data-coverage', 'broad')
})


test('Exp5 bench: contact lifts tarnish, brightens silver and darkens aluminium', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/quick-silver')
  const bench = page.getByTestId('quick-silver-bench')
  // A13: a restoration studio briefing first; no mechanism note or diagram before a trial.
  await expect(page.locator('.labframe-briefing')).toContainText('restoration studio')
  await expect(bench.getByText(/changes back to silver metal/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Show the Quick Silver diagram' })).toHaveCount(0)
  await page.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  await expect(bench).toHaveAttribute('data-duration-band', 'standard')
  await expect(bench.getByText(/not guide times/)).toBeVisible()
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/Path complete/)
  // Complete touching path is marked at the seam; the tarnish mask is still the
  // starting dark one — animation never advances the outcome before a trial.
  await expect(bench.getByTestId('quick-electron-path')).toBeVisible()
  await expect(bench.locator('[data-tarnish-mask="strong"]')).toBeVisible()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-lifted-bright')
  await expect(bench).toHaveAttribute('data-tarnish', 'lifted')
  await expect(bench).toHaveAttribute('data-aluminium', 'darkened')
  await expect(bench.locator('[data-chip="tarnish-lifted"]')).toBeVisible()
  await expect(bench.locator('[data-chip="aluminium-darkened"]')).toBeVisible()
  await expect(bench.locator('[data-tarnish-mask="lifted"]')).toBeVisible()
  await expect(page.getByTestId('quick-silver-closeup')).toHaveAttribute('data-tarnish', 'lifted')
  await expect(page.getByTestId('quick-aluminium-closeup')).toHaveAttribute('data-aluminium', 'darkened')
  await expect(page.getByRole('cell', { name: /Tarnish much less visible/ })).toBeVisible()
  await expect(page.getByText(/quick-silver-lifted-bright/)).toHaveCount(0)
})

test('Exp5 bench: noncontact control keeps the tarnish (guide control)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/quick-silver')
  const bench = page.getByTestId('quick-silver-bench')
  await page.getByLabel('Noncontact control — aluminium in the same electrolyte, not touching', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/Path broken/)
  await expect(bench.getByTestId('quick-electron-path')).toHaveCount(0)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No — the tarnish should stay with this arrangement', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-noncontact')
  await expect(bench).toHaveAttribute('data-tarnish', 'strong')
  await expect(bench).toHaveAttribute('data-aluminium', 'bright')
  await expect(page.getByRole('cell', { name: /Tarnish remains — aluminium nearby but not touching/ })).toBeVisible()
})

test('Exp5 bench: dry touching pair keeps the tarnish (no electrolyte path)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/quick-silver')
  const bench = page.getByTestId('quick-silver-bench')
  await page.getByLabel('Dry pair (validity control) — aluminium touching, no electrolyte', { exact: true }).check()
  await page.getByRole('button', { name: /Standard virtual soak/ }).click()
  await expect(bench.locator('.labframe-silver-feedback')).toContainText(/No electrolyte path/)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No — the tarnish should stay with this arrangement', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-dry')
  await expect(bench).toHaveAttribute('data-tarnish', 'strong')
  await expect(page.getByRole('cell', { name: /Tarnish remains — touching, but no electrolyte path/ })).toBeVisible()
})

test('Exp5 bench: contact with no soak time yet stays tarnished (no guessed brightening)', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/quick-silver')
  const bench = page.getByTestId('quick-silver-bench')
  await page.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await page.getByRole('button', { name: /No soak time yet/ }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('No — the tarnish should stay with this arrangement', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-not-applied')
  await expect(bench).toHaveAttribute('data-tarnish', 'strong')
  await expect(bench).toHaveAttribute('data-aluminium', 'bright')
})

test('fruit cell: each guide sample reads its guide potential against copper, sample as anode', async ({ page }) => {
  // Six full trials in one test: about 20 s locally both before and after A01,
  // so the default 30 s budget was too tight for CI runners (team run 51109290592).
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  const cases: { sample: RegExp; cell: string; roles: string }[] = [
    { sample: /magnesium/i, cell: '1.8', roles: 'magnesium' },
    { sample: /aluminium/i, cell: '0.92', roles: 'aluminium' },
    { sample: /zinc/i, cell: '0.82', roles: 'zinc' },
    { sample: /steel \(iron\)/i, cell: '0.55', roles: 'steel' },
    { sample: /tin/i, cell: '0.4', roles: 'tin' },
    { sample: /lead/i, cell: '0.28', roles: 'lead' },
  ]
  for (const c of cases) {
    await runFruitCase(page, { ...c, clips: true, orientation: /guide setup/i, announce: 'Meter reading:' })
  }
})

test('fruit cell: glass control shows no reading, reversed leads flip the sign, copper reads a true zero, unclipped is disconnected', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)

  // Glass control: unavailable/nonconductive on the potential channel — never a 0 V cell.
  await runFruitCase(page, {
    sample: /glass — non-conductive control/i,
    clips: true,
    orientation: /guide setup/i,
    cell: /glass strip does not conduct/i,
    announce: 'No meter reading. The glass strip does not conduct',
  })

  // Reversed leads: same guide magnitude, negative sign.
  await runFruitCase(page, {
    sample: /magnesium/i,
    clips: true,
    orientation: /reversed leads/i,
    cell: '-1.8',
    roles: 'magnesium',
    announce: 'Meter reading: -1.8 volts.',
  })

  // Copper against copper: a true 0 V reading (0, not "no reading").
  await runFruitCase(page, {
    sample: /copper/i,
    clips: true,
    orientation: /guide setup/i,
    cell: '0',
    announce: 'Meter reading: 0 volts.',
  })

  // Clips released: disconnected — no reading, distinct from the true zero above.
  await runFruitCase(page, {
    sample: /magnesium/i,
    clips: false,
    orientation: /guide setup/i,
    cell: /Disconnected — nothing is connected/i,
    announce: 'No meter reading. Disconnected',
  })
})

test('learner recorder: a typed observation is kept in evidence and survives reload', async ({ page }) => {
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await expect(page.getByRole('heading', { name: 'Experiment 2: Mr. Copper and Miss Sulfate' })).toBeVisible()
  await page.locator('[data-specimen="Mg"]').click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('A copper coating forms on the specimen', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: 'Rapid reaction — reddish copper deposit forms and bubbles rise' })).toBeVisible()

  const note = 'Reddish coating spreading over the magnesium, bubbles rising.'
  await page.locator('.labframe-recorder input[type="text"]').first().fill(note)
  await page.getByRole('button', { name: 'Record observation' }).click()
  await expect(page.locator('.labframe-recorded')).toContainText(note)

  // The learner's own words are part of the checkpoint: wait for the async
  // save to land in IndexedDB (same poll pattern as offline.spec.ts), then
  // reload resumes with them.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            new Promise<string>((resolve, reject) => {
              const open = indexedDB.open('rust-coast')
              open.onerror = () => reject(open.error)
              open.onsuccess = () => {
                const get = open.result.transaction('meta').objectStore('meta').getAll()
                get.onsuccess = () => resolve(JSON.stringify(get.result))
                get.onerror = () => reject(get.error)
              }
            }),
        ),
      { timeout: 15_000 },
    )
    .toContain('Reddish coating spreading over the magnesium')
  await page.reload()
  await expect(page.locator('.labframe-recorded')).toContainText(note)
})

test('A16: Ama helps only when asked, one hint at a time, and gives focus back', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/fruit-juice-objective')
  await expect(page.locator('.ama-panel')).toHaveCount(0)
  const ask = page.getByRole('button', { name: 'Ask Ama' })
  await ask.click()
  const panel = page.getByRole('complementary', { name: 'Ama’s help' })
  await expect(panel).toContainText('(hint 1 of 2)')
  await expect(panel).toHaveAttribute('data-rule', 'setup-missing:1')
  await expect(panel.locator('.ama-text')).toBeFocused()
  await panel.getByRole('button', { name: 'Another hint' }).click()
  await expect(panel).toHaveAttribute('data-rule', 'setup-missing:2')
  await expect(panel.getByRole('button', { name: 'Another hint' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.ama-panel')).toHaveCount(0)
  await expect(ask).toBeFocused()
  const results = await new AxeBuilder({ page }).include('.labframe-hud').withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(results.violations.map((v) => v.id)).toEqual([])
})

test('A16: in Exp2, Ama never states the activity order before the comparison', async ({ page }) => {
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await runCondition(page, 'mr-copper-miss-sulfate', 'al')
  await page.getByRole('button', { name: 'Ask Ama' }).click()
  const panel = page.getByRole('complementary', { name: 'Ama’s help' })
  for (let i = 0; i < 3; i++) {
    await expect(panel).not.toContainText(/most reactive|Mg, Al, Zn/)
    const more = panel.getByRole('button', { name: 'Another hint' })
    if ((await more.count()) === 0) break
    await more.click()
  }
})
