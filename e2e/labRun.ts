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
      await set.filter({ hasText: 'Lead arrangement' }).getByLabel(/guide setup/i).check()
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

/** Exp1 opens on the four-cup comparison; these journeys use the one-cup bench. */
export async function openOneCupBench(page: Page): Promise<void> {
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

const EXP1_EXPLAIN: readonly RegExp[] = [
  /Anode, Cathode, Metallic pathway, Electrolyte/,
  /Both on the wool/,
  /salt-water wool turned murky/,
  /Water and salt water show visible rust/,
  /Dissolved salt adds ions/,
  /Bubbles alone do not prove hydrogen/,
  /Keep it as dry as practical/,
  /Conditions affected visible change/,
]

/**
 * Completes Experiment 1 through the real lab UI, as exp1-journey does but
 * without its extra checks: each guide liquid at the initial, 5-minute and
 * 15–20-minute looks (labelled test notes), the ACME explanation once, then
 * "Finish the investigation". Start on the lab's setup stage.
 */
export async function completeExp1(page: Page): Promise<void> {
  const liquids = [
    ['peroxideSalt', 'Hydrogen peroxide + salt'],
    ['water', 'Water'],
    ['peroxide', 'Hydrogen peroxide'],
    ['saltWater', 'Salt water'],
  ] as const
  // Exp1 opens on the four-cup comparison; this driver uses the one-cup bench.
  await openOneCupBench(page)
  for (const [i, [medium, label]] of liquids.entries()) {
    if (i > 0) await nextCondition(page)
    await page.locator(`[data-medium="${medium}"]`).click()
    await page.getByRole('button', { name: 'Continue to prediction' }).click()
    await page.getByLabel(label, { exact: true }).check()
    await page.getByRole('button', { name: 'Run trial' }).click()
    await page.getByRole('textbox', { name: /What you noticed at the start/ }).fill('TEST NOTE: wool in the liquid')
    await page.getByRole('button', { name: 'Record observation' }).click()
    await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
    await page.getByLabel('I could not tell').check()
    await page.getByRole('button', { name: 'Record observation' }).click()
    await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
    await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()
    // Rules version 2: a note at 15–20 minutes, written before the guide example appears.
    await page.getByRole('textbox', { name: /What you noticed at 15–20 minutes/ }).fill('TEST NOTE: the wool after 15 minutes')
    await page.getByRole('button', { name: 'Show the guide example' }).click()
    await expect(page.getByRole('textbox', { name: /What you noticed at 15–20 minutes/ })).not.toBeEditable()
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    if (i === 0) {
      await page.getByRole('button', { name: 'Explain your results' }).click()
      for (const answer of EXP1_EXPLAIN) {
        await page.getByLabel(answer).check()
        await page.getByRole('button', { name: 'Check answer' }).click()
      }
    }
  }
  await expect(page.locator('.labframe-requirements')).toContainText('Every required condition has evidence.')
  await page.getByRole('button', { name: 'Finish the investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
}

/**
 * Completes Experiment 3 through the real lab UI, as teacher-core-gate does:
 * the magnesium pair, the explanation (all right first time), then the other
 * guide pairs and the glass control. Start on the lab's setup stage.
 */
export async function completeExp3(page: Page): Promise<void> {
  const lab = 'fruit-juice-objective'
  await runCondition(page, lab, 'mg')
  await page.getByRole('button', { name: 'Explain your results' }).click()
  for (const answer of [/different potentials, so a voltage appears/, /Electrons travel through the metal wire/]) {
    await page.getByLabel(answer).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  await page.getByLabel('From the anode to the cathode.').check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await page.getByRole('button', { name: /Move “The anode metal gives up electrons” up/ }).click()
  await page.getByRole('button', { name: /Move “Electrons arrive at the cathode” down/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  for (const answer of [
    /reading changes sign, but the sample strip is still the anode/,
    /No complete circuit — so no meaningful reading/,
    /Essentially no current flows/,
    /zinc corrodes sacrificially/,
  ]) {
    await page.getByLabel(answer).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  await finishRemaining(page, lab, ['al', 'zn', 'fe', 'sn', 'pb', 'glass'])
}

/** How many checks the saved town-challenge record holds (0 when none is saved yet), read from IndexedDB. */
export async function savedChallengeAttempts(page: Page, scope: string, challengeId: string): Promise<number> {
  return page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('rust-coast')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise<number>((resolve, reject) => {
        const req = db.transaction('meta', 'readonly').objectStore('meta').get(key)
        req.onsuccess = () => resolve((req.result as { value?: { attempts?: number } } | undefined)?.value?.attempts ?? 0)
        req.onerror = () => reject(req.error)
      })
    } finally {
      db.close()
    }
  }, `townChallenge:${scope}:${challengeId}`)
}
