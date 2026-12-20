// The shared experiment lab frame in a real browser: empty state and invalid
// advance, a valid setup→predict→run→observe→explain→complete flow on
// Experiment 3, keyboard-only interaction, mobile Bench/Notebook tabs,
// undo, the reset confirmation, and resume after reload. All controls are
// HTML; the bench drawings are decoration.
import { expect, test } from './helpers.ts'

const EXP3 = '#/experiment/fruit-juice-objective'

/** The fieldset for one apparatus variable, by its legend text. */
const fieldset = (page: import('@playwright/test').Page, legend: string) =>
  page.locator('fieldset.labframe-var').filter({ hasText: legend })

async function setUpExp3(page: import('@playwright/test').Page) {
  await fieldset(page, 'Left metal').getByLabel(/steel/i).check()
  await fieldset(page, 'Right metal').getByLabel(/copper/i).check()
  await fieldset(page, 'Electrolyte').getByLabel(/salt water/i).check()
  await page.getByLabel(/meter clips connected/i).check()
}

test('empty state: empty bench, still-needed list, and Continue explains why it cannot advance', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await expect(page.getByText('The bench is empty.')).toBeVisible()
  await expect(page.locator('.labframe-needed')).toContainText('Still needed: Left metal, Right metal, Electrolyte, Meter clips connected.')
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeVisible()

  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Still needed:')
  // Still on the setup stage: the same button is still there.
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeVisible()
})

test('valid flow: apparatus, prediction, trial readings, explanation, completion — and resume after reload', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  await setUpExp3(page)
  await page.getByRole('button', { name: 'Add 1 hour' }).click()
  await expect(page.getByText('Simulated time: 1 hour')).toBeVisible()

  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Choose a prediction first.')

  await page.getByLabel('The left metal').check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Trial run.')
  // Domain readings in the evidence table: Fe/Cu nominal gap 0.325 V, steel is the anode.
  await expect(page.getByText(/Evidence from the completed trial/)).toBeVisible()
  await expect(page.getByText(/Completed trial: attempt 1/)).toBeVisible()
  await expect(page.getByRole('cell', { name: '0.325' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'V', exact: true }).first()).toBeVisible()
  await expect(page.getByText(/Anode and cathode: steel/)).toBeVisible()
  // Optional reflection (unscored) can be written during observation.
  await page.getByLabel(/Your reflection/).fill('The steel side surprised me — it gave up electrons.')
  // Evidence notebook (side panel on wide screens) froze the trial.
  await expect(page.getByText(/Trial evidence · Attempt 1 · Simulated time: 1 hour/)).toBeVisible()

  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await page.getByLabel(/juice creates voltage by itself/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/Hint:/)).toBeVisible()

  await page.getByLabel(/different potentials, so a voltage appears/).check()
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
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  await expect(page.getByText('Simulated time on the final attempt: 1 hour')).toBeVisible()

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

test('keyboard: radios and buttons work with focus + Space/Enter, no pointer needed', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  const steel = fieldset(page, 'Left metal').getByLabel(/steel/i)
  await steel.focus()
  await page.keyboard.press('Space')
  await expect(steel).toBeChecked()

  const cont = page.getByRole('button', { name: 'Continue to prediction' })
  await cont.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.labframe-feedback')).toContainText('Still needed:')
})

test('mobile: Bench/Notebook tabs switch panels, and a rate reading shows its sourced unit', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notebook', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Notebook', exact: true }).click()
  await expect(page.getByText('Nothing here yet. After your first trial')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeHidden()

  await page.getByRole('button', { name: 'Bench', exact: true }).click()
  await fieldset(page, 'Specimen metal').getByLabel(/steel/i).check()
  await fieldset(page, 'Condition').getByLabel(/salt water/i).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Splash zone', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: '42.5' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'µm/y' }).first()).toBeVisible()
})

test('undo removes the last apparatus choice; reset needs confirmation and cancel keeps the session', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(EXP3)
  const steel = fieldset(page, 'Left metal').getByLabel(/steel/i)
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

test('poly-coat: changing the coating clears the condition instead of deadlocking setup', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/poly-coat')
  await fieldset(page, 'Coating').getByLabel(/polymer coat/i).check()
  await fieldset(page, 'Coating condition').getByLabel(/scratched coat/i).check()
  await fieldset(page, 'Environment').getByLabel(/salt water/i).check()
  // Switch the governing variable off: the dependent condition must cascade-clear.
  await fieldset(page, 'Coating').getByLabel(/no coating/i).check()
  await expect(fieldset(page, 'Coating condition')).toContainText('applies once Coating is set')
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
})

test('qualitative readings show words, not derivation codes', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await fieldset(page, 'Metal specimen').getByLabel(/steel/i).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel(/Yes — copper will be pushed out/).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: /Copper pushed out — copper should coat the specimen/ })).toBeVisible()
  await expect(page.getByText(/displacement-expected/)).toHaveCount(0)
})
