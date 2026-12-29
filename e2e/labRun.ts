// Shared e2e drivers for the C04 official completion rule: run one more
// required condition of an official experiment through the real lab UI
// (set up on the bench, predict, run, write the learner note the rule asks
// for, continue), so journeys reach "Experiment complete" the same way a
// learner must. Readings always come from the app; learner notes are
// labelled test text. Per-condition setup uses the same bench controls the
// journeys use.
import { expect, type Page } from '@playwright/test'

export type LabId = 'mr-copper-miss-sulfate' | 'fruit-juice-objective' | 'poly-coat' | 'quick-silver' | 'silver-pennies'

const EXP3_SAMPLE: Record<string, RegExp> = {
  mg: /magnesium/i,
  al: /aluminium/i,
  zn: /zinc/i,
  fe: /steel \(iron\)/i,
  sn: /tin/i,
  pb: /lead/i,
  glass: /glass — non-conductive control/i,
}

const EXP5_ARRANGEMENT: Record<string, string> = {
  contact: 'Contact — aluminium touching the silver, both in electrolyte',
  noncontact: 'Noncontact control — aluminium in the same electrolyte, not touching',
}

const EXP6_MODE: Record<string, string> = {
  correct: 'Correct polarity — zinc anode (+), penny cathode (−)',
  reversed: 'Reversed polarity — penny anode (+), zinc cathode (−)',
}

async function setUp(page: Page, lab: LabId, condition: string): Promise<void> {
  switch (lab) {
    case 'mr-copper-miss-sulfate':
      await page.locator(`[data-specimen="${condition.charAt(0).toUpperCase()}${condition.slice(1)}"]`).click()
      return
    case 'fruit-juice-objective': {
      const set = page.locator('fieldset.labframe-var')
      await set.filter({ hasText: 'Sample strip' }).getByLabel(EXP3_SAMPLE[condition]!).check()
      await page.getByLabel(/both meter clips attached/i).check()
      await set.filter({ hasText: 'Lead arrangement' }).getByLabel(/standard setup/i).check()
      return
    }
    case 'poly-coat':
      await page.locator('[data-sample-card="bare"]').click()
      await page.locator(`[data-env="${condition}"]`).click()
      await page.getByRole('button', { name: 'Add 1 day' }).click()
      return
    case 'quick-silver':
      await page.getByLabel(EXP5_ARRANGEMENT[condition]!, { exact: true }).check()
      await page.getByRole('button', { name: /Standard virtual soak/ }).click()
      return
    case 'silver-pennies':
      await page.getByLabel(EXP6_MODE[condition]!, { exact: true }).check()
      await page.getByRole('button', { name: /Standard powered run \(1 hour\)/ }).click()
      return
  }
}

/** Exp1 opens as the voyage game; the lab frame is its simple version. */
export async function openSimpleVersion(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Simple version' }).click()
}

/** The simple version starts on the four-cup comparison; these journeys use the one-cup bench. */
export async function openOneCupBench(page: Page): Promise<void> {
  await openSimpleVersion(page)
  await page.getByRole('button', { name: 'Test one cup at a time instead' }).click()
}

/** Writes a labelled test note in every open learner recorder. */
export async function recordNotes(page: Page): Promise<void> {
  const recorders = page.locator('form.labframe-recorder')
  const n = await recorders.count()
  for (let i = 0; i < n; i++) {
    const form = recorders.nth(i)
    await form.getByRole('textbox').fill('TEST NOTE: what I saw on the bench')
    await form.getByRole('button', { name: 'Record observation' }).click()
  }
}

/**
 * From the setup stage: runs one condition, records its notes and continues
 * to the observe stage. Leaves the next step (explain, next condition or
 * finish) to the caller.
 */
export async function runCondition(page: Page, lab: LabId, condition: string): Promise<void> {
  await setUp(page, lab, condition)
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.locator('.labframe-panel fieldset.labframe-var').first().getByRole('radio').first().check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await recordNotes(page)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
}

export async function nextCondition(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Test the next condition' }).click()
  await expect(page.getByRole('button', { name: 'Continue to prediction' })).toBeVisible()
}

/**
 * From the observe stage after the explanation: runs each remaining
 * condition and finishes the investigation.
 */
export async function finishRemaining(page: Page, lab: LabId, conditions: readonly string[]): Promise<void> {
  for (const c of conditions) {
    await nextCondition(page)
    await runCondition(page, lab, c)
  }
  await expect(page.locator('.labframe-requirements')).toContainText('Every required condition has evidence.')
  await page.getByRole('button', { name: 'Finish the investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
}
