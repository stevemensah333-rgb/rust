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
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'
import { openOneCupBench, openSimpleVersion } from './labRun.ts'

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
  await expect(page.getByText(/no example result for this look/)).toBeVisible()
  await page.getByRole('textbox', { name: /What you noticed at the start/ }).fill('TEST: grey wool sitting in the liquid')
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 5-minute look' })).toBeVisible()
  await expect(page.getByText(/no example result for this look/)).toBeVisible()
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
  await openOneCupBench(page)
  await expect(page.getByText(/Four identical containers of steel wool/)).toBeVisible()

  // --- Liquid 1: peroxide + salt, including the optional 24-hour look. ---
  await runLiquid(page, 'peroxideSalt', 'Hydrogen peroxide + salt water')
  await earlyLooks(page, 'peroxideSalt', 'seen')
  await expect(page.getByRole('cell', { name: 'Extensive visible reaction and disintegration' })).toBeVisible()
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
  await expect(page.getByRole('cell', { name: /Little or no visible rust/ })).toBeVisible()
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
  await expect(page.locator('.labframe-checkpoints')).toContainText('Extensive visible reaction and disintegration')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Darkened/disintegrated wool')
  await expect(page.locator('.labframe-checkpoints')).toContainText('Some murkiness or small particles')
  await expect(page.locator('.labframe-notebook')).toContainText('could not tell')
})

async function expectAccessible(page: Page, step: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), step).toEqual([])
}

test('Exp1 four-cup comparison: mix, predict once, compare, save, explain, then Break the ACME', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/corrosion-exposure')
  await openSimpleVersion(page)
  const cups = page.locator('.fourcup-cup')
  const codes = () => cups.evaluateAll((els) => els.map((el) => el.getAttribute('data-code')))

  // Mixing by tap; the bench will not continue without four different guide mixes.
  await page.getByRole('button', { name: 'Cup 1: add Water' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('1 of 4 different test mixes ready.')
  await page.getByRole('button', { name: 'Fill the four standard cups' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expectAccessible(page, 'predict')
  await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Choose a prediction first.')
  await page.getByLabel('Hydrogen peroxide + salt water', { exact: true }).check()
  await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()

  // No outcome at the looks the guide does not describe; notes are needed to move on.
  expect(await codes()).toEqual(['none', 'none', 'none', 'none'])
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Add a note for every cup before you move the clock on.')
  await page.getByLabel('Cup 1 note, Initial look').fill('TEST: grey wool')
  await page.getByRole('button', { name: 'I could not tell for the blank cups' }).click()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await page.getByRole('button', { name: 'I could not tell for the blank cups' }).click()

  // An unfinished comparison survives a reload.
  await page.reload()
  await openSimpleVersion(page)
  await expect(page.locator('.fourcup-clock [aria-current="step"]')).toHaveText('5-minute look')
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  expect(await codes()).toEqual(['wool-little-early-change', 'wool-murky-early', 'wool-peroxide-early', 'wool-extensive-early'])
  await expect(page.locator('.fourcup-table-wrap')).toContainText('TEST: grey wool')
  await page.getByRole('button', { name: 'Move the clock to 24-hour look (optional)' }).click()
  await expectAccessible(page, 'compare')
  await page.getByRole('button', { name: 'Save this comparison as evidence' }).click()

  // Saved as four ordinary trials: only the explanation is still needed.
  await expect(page.locator('.labframe-requirements li')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^2\. Break the ACME/ })).toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()

  await page.getByRole('button', { name: /^2\. Break the ACME/ }).click()
  await page.getByRole('button', { name: /^Extra salt/ }).click()
  await expect(page.locator('.acme-result')).toContainText('Corrosion is active')
  await expectAccessible(page, 'acme')
  await page.getByRole('button', { name: /^Take out the oxygen/ }).click()
  await page.getByRole('button', { name: 'Next scenario' }).click()
  await page.getByRole('button', { name: /^Insulating washer/ }).click()
  await page.getByRole('button', { name: 'Next scenario' }).click()
  await page.getByRole('button', { name: /^Zinc coat/ }).click()
  await expect(page.getByText('You stopped corrosion in all three scenarios.')).toBeVisible()
})

test('Exp1 voyage: play to harbour with the rewards, and the lab completes once', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/corrosion-exposure')
  const tap = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  await expect(page.locator('.voyage-stage[data-status="loading"]')).toHaveCount(0)
  for (const c of ['anode', 'cathode', 'metallic path', 'electrolyte']) await tap(`Meet the ${c}`)
  await expectAccessible(page, 'crew')
  await tap('Go to the test bench')
  for (const n of [1, 2, 3, 4]) await tap(new RegExp(`^Cup ${n} .*pour it in`))
  await tap('All filled. Make a prediction')
  await tap(/^Cup 4 .*will change the most/)
  await tap('Start the clock')
  // Students never see talk of a teacher guide, on any step.
  const noGuide = async (where: string) => expect(await page.getByRole('main').innerText(), where).not.toMatch(/guide/i)
  await noGuide('initial look')
  // No outcome is described at the looks the guide does not cover.
  await expect(page.locator('.voyage-stage')).not.toContainText(/rust|reaction|murkiness/i)
  await tap('No change I can see')
  await tap('Same for the other cups')
  await tap('Move the clock to 5-minute look')
  await tap('I could not tell')
  await tap('Same for the other cups')
  // Unfinished voyages survive a reload.
  await page.reload()
  const log = page.getByRole('textbox', { name: /^Ship’s log Write what you see/ })
  await expect(log).toHaveValue('')
  await tap('Move the clock to 15–20-minute look')
  await tap(/^Cup 1 .*changed the most/)
  await expect(page.locator('.voyage-reply')).toContainText('Which wool is falling apart?')
  await expect(page.locator('.voyage-hull')).toContainText('75%')
  await expectAccessible(page, 'reaction')
  await tap(/^Cup 4 .*changed the most/)
  await expect(page.locator('.is-points dd')).toHaveText('100')
  await noGuide('reaction')
  await tap('Wait until 24 hours')
  // The Captain needs the learner's own words, not only the taps.
  await tap('Report to the Captain')
  await expect(page.locator('.voyage-reply')).toContainText('The Captain wants your own words')
  await expect(log).toBeFocused()
  await log.fill('TEST: cups 1 and 2 went brown, cup 4 fell apart')
  await expectAccessible(page, 'log')
  await tap('Report to the Captain')
  const answers = [
    /^Anode, Cathode, Metallic pathway, Electrolyte/, /^Both on the wool/, /salt-water wool turned murky/, /^Water and salt water show visible rust/,
    /^Dissolved salt adds ions/, /^Bubbles alone do not prove/, /^Keep it as dry as practical/, /^Conditions affected visible change/,
  ]
  for (const a of answers) {
    await noGuide('question')
    await tap(a)
    await noGuide('answer')
    await tap('Next')
  }
  await tap(/^Salt water with plenty of oxygen/)
  await tap('Next')
  await expect(page.getByRole('heading', { name: 'Why protect the hull?' })).toBeVisible()
  await expect(page.locator('.voyage-verdict')).toContainText('Rusting')
  // Every protection is watched before one is chosen.
  await tap(/^Barrier paint/)
  await expect(page.locator('.voyage-verdict')).toContainText('Protected')
  await tap(/^Impressed current/)
  await expect(page.getByRole('button', { name: /and sail$/ })).toHaveCount(0)
  await tap(/^Zinc anodes/)
  await noGuide('protect')
  await expectAccessible(page, 'protect')
  await tap('Use zinc anodes and sail')
  await expect(page.getByRole('heading', { name: 'Safe in harbour' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Your best: 500 points, 3 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 1 complete.')).toBeVisible()
  await expectAccessible(page, 'harbour')

  // One investigation, however it was played.
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  // The log is in the saved lab record, which the notebook and teacher results read.
  const saved = await page.evaluate(async () => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    const rows = await Promise.all([...db.objectStoreNames].map((n) => new Promise<unknown[]>((ok) => {
      const r = db.transaction(n).objectStore(n).getAll()
      r.onsuccess = () => ok(r.result)
    })))
    db.close()
    return JSON.stringify(rows)
  })
  expect(saved).toContain('"reflection":"Ship’s log. 24 h: TEST: cups 1 and 2 went brown, cup 4 fell apart"')
  await page.getByRole('button', { name: 'Play the voyage' }).click()
  await page.getByRole('link', { name: 'Back to town' }).click()
  await expect(page.getByRole('main').getByText('1 of 6 investigations complete')).toBeVisible()
})
