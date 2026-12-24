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
import { openOneCupBench } from './labRun.ts'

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

/**
 * Initial and 5-minute notes (no reference shown), then the 15–20-minute look,
 * where the learner's note comes first and the guide example appears only
 * after it (rules version 2).
 */
async function earlyLooks(page: Page, medium: string, fiveMinute: 'seen' | 'could-not-tell', late: 'seen' | 'could-not-tell' = 'seen') {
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
  // The guide example waits for this trial's own 15–20-minute note; the drawing is still there to observe.
  await expect(page.getByRole('cell', { name: 'Write your 15–20-minute note first. Then the guide example appears.' })).toBeVisible()
  const held = 'Early look (15–20 min): Write your 15–20-minute note first.'
  await expect(page.locator('.labframe-exp1-list')).toContainText(held)
  const note = page.getByRole('textbox', { name: /What you noticed at 15–20 minutes/ })
  if (late === 'could-not-tell') {
    await page.getByLabel('I could not tell').check()
  } else {
    await note.fill('TEST: the wool looks different now')
  }
  // Writing alone shows nothing; "Show the guide example" saves and locks the note, then reveals it.
  await expect(page.locator('tr[data-guide="hidden"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Show the guide example' }).click()
  await expect(page.locator('tr[data-guide="hidden"]')).toHaveCount(0)
  await expect(page.locator('.labframe-guide-example')).toBeFocused()
  await expect(note).not.toBeEditable()
  await expect(page.locator('.labframe-exp1-list')).not.toContainText(held)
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
  await runLiquid(page, 'peroxideSalt', 'Hydrogen peroxide + salt')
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
  await expect(page.locator('.labframe-requirements')).not.toContainText('Hydrogen peroxide + salt')
  await nextCondition(page)

  // --- Liquid 2: plain water (5-minute look: could not tell). ---
  await runLiquid(page, 'water', 'Water')
  await earlyLooks(page, 'water', 'could-not-tell', 'could-not-tell')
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

async function expectAccessible(page: Page, step: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), step).toEqual([])
}

test('Exp1 four-cup comparison: mix, predict once, compare, save, explain, then Break the ACME', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/corrosion-exposure')
  const cups = page.locator('.fourcup-cup')
  const codes = () => cups.evaluateAll((els) => els.map((el) => el.getAttribute('data-code')))

  // Mixing by tap; the bench will not continue without four different guide mixes.
  await page.getByRole('button', { name: 'Cup 1: add Water' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('1 of 4 different guide mixes ready.')
  await page.getByRole('button', { name: 'Fill the guide’s four cups' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expectAccessible(page, 'predict')
  await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Choose a prediction first.')
  await page.getByLabel('Hydrogen peroxide + salt', { exact: true }).check()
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
  await expect(page.locator('.fourcup-clock [aria-current="step"]')).toHaveText('5-minute look')
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  // The drawings show what there is to see; each cup's guide example waits for its own note (rules version 2).
  expect(await codes()).toEqual(['wool-little-early-change', 'wool-murky-early', 'wool-peroxide-early', 'wool-extensive-early'])
  const guide = page.locator('.fourcup-cup [data-guide]')
  await expect(guide).toHaveText(Array(4).fill(/Guide example\s*Write your note, then press “Show the guide example”/))
  await expect(page.locator('.fourcup-grid')).not.toContainText('Extensive visible reaction')
  await expect(page.locator('.fourcup-table-wrap')).not.toContainText('Extensive visible reaction')
  await expect(page.locator('.fourcup-table-wrap')).toContainText('TEST: grey wool')
  // Saving or moving on without the 15–20-minute notes is refused.
  await page.getByRole('button', { name: 'Save this comparison as evidence' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Cup 1 still needs a note at the 15–20-minute look.')
  await page.getByRole('button', { name: 'Move the clock to 24-hour look (optional)' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Add a note for every cup before you move the clock on.')
  // "Show the guide example" is not available before the note.
  const reveal4 = page.getByRole('button', { name: 'Show the guide example for cup 4' })
  await expect(reveal4).toHaveAttribute('aria-disabled', 'true')
  await reveal4.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.labframe-feedback')).toHaveText('Write a note for cup 4, or choose “I could not tell”, before you see the guide example.')
  await expect(page.locator('.fourcup-cup[data-cup="4"] [data-guide]')).toHaveAttribute('data-guide', 'hidden')
  // Typing a note is not enough to see the example.
  const note4 = page.getByLabel('Cup 4 note, 15–20-minute look')
  await note4.fill('TEST: orange and fizzing')
  await expect(page.locator('.fourcup-cup[data-cup="4"] [data-guide]')).toHaveAttribute('data-guide', 'hidden')
  await expect(page.locator('.fourcup-cup[data-cup="4"]')).not.toContainText('Extensive visible reaction')
  // Confirming by keyboard locks the note and moves focus to the example.
  await reveal4.focus()
  await page.keyboard.press('Enter')
  const guide4 = page.locator('.fourcup-cup[data-cup="4"] [data-guide]')
  await expect(guide4).toHaveAttribute('data-guide', 'shown')
  await expect(guide4).toBeFocused()
  await expect(page.locator('.fourcup-cup[data-cup="4"]')).toContainText('Extensive visible reaction and disintegration in the example')
  await expect(page.locator('.fourcup-cup[data-cup="4"]')).toContainText('You have seen the guide example, so this note is locked.')
  await expect(note4).not.toBeEditable()
  await expect(note4).toHaveValue('TEST: orange and fizzing')
  await expect(page.locator('.fourcup-cup[data-cup="1"] [data-guide]')).toHaveAttribute('data-guide', 'hidden')
  // "I could not tell" fills the blank notes but shows no example by itself.
  await page.getByRole('button', { name: 'I could not tell for the blank cups' }).click()
  await expect(page.locator('.fourcup-cup [data-guide="shown"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Move the clock to 24-hour look (optional)' }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText('Show the guide example for every cup before you move on.')
  for (const n of [1, 2, 3]) await page.getByRole('button', { name: `Show the guide example for cup ${n}` }).click()
  await expect(page.locator('.fourcup-cup [data-guide="shown"]')).toHaveCount(4)
  await expect(page.locator('.fourcup-table-wrap')).toContainText('Your note: TEST: orange and fizzing · Guide example: Extensive visible reaction')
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
  await expect(page.locator('.acme-result')).toContainText('the peroxide itself gives off oxygen')
  await page.getByRole('button', { name: /^Barrier coating/ }).click()
  await page.getByRole('button', { name: 'Next scenario' }).click()
  await page.getByRole('button', { name: /^Insulating washer/ }).click()
  await page.getByRole('button', { name: 'Next scenario' }).click()
  await page.getByRole('button', { name: /^Zinc coat/ }).click()
  await expect(page.getByText('You stopped corrosion in all three scenarios.')).toBeVisible()
})

/** Four guide cups, one prediction, clock started at the initial look. */
async function startComparison(page: Page) {
  await page.goto('#/experiment/corrosion-exposure')
  await page.getByRole('button', { name: 'Fill the guide’s four cups' }).click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('Water', { exact: true }).check()
  await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()
}

/** Notes "could not tell" for every blank cup at the initial, 5-minute and 15–20-minute looks, then shows each 15–20 guide example. */
async function toGuideLook(page: Page) {
  for (const look of ['5-minute look', '15–20-minute look']) {
    await page.getByRole('button', { name: 'I could not tell for the blank cups' }).click()
    await page.getByRole('button', { name: `Move the clock to ${look}` }).click()
  }
  await page.getByRole('button', { name: 'I could not tell for the blank cups' }).click()
  for (const n of [1, 2, 3, 4]) await page.getByRole('button', { name: `Show the guide example for cup ${n}` }).click()
}

/** The saved Exp1 session checkpoint exactly as IndexedDB holds it (null before the first save). */
async function storedExp1(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const get = open.result.transaction('meta').objectStore('meta').get('experimentSession:explore:corrosion-exposure')
          get.onsuccess = () => resolve(get.result ? JSON.stringify(get.result.value) : null)
          get.onerror = () => reject(get.error)
        }
      }),
  )
}

/** All five stages sit fully inside the charcoal HUD, clear of its rounded corners, with no label cut off. */
async function expectStageTrackFits(page: Page, label: string) {
  await expect(page.locator('.labframe-stages')).toBeVisible()
  const m = await page.evaluate(() => {
    const hud = document.querySelector('.labframe-hud')!.getBoundingClientRect()
    const track = document.querySelector('.labframe-stages') as HTMLElement
    const radius = parseFloat(getComputedStyle(document.querySelector('.labframe-hud')!).borderBottomLeftRadius)
    return {
      radius,
      overflow: track.scrollWidth - track.clientWidth,
      stages: [...track.querySelectorAll<HTMLElement>('.labframe-stage-btn')].map((b) => {
        const r = b.getBoundingClientRect()
        return {
          name: b.textContent,
          left: r.left - hud.left,
          right: hud.right - r.right,
          below: hud.bottom - r.bottom,
          clipped: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1,
        }
      }),
    }
  })
  expect(m.stages, label).toHaveLength(5)
  expect(m.overflow, `${label}: stage track scrolls sideways`).toBeLessThanOrEqual(0)
  for (const s of m.stages) {
    expect(s.clipped, `${label}: ${s.name} label cut off`).toBe(false)
    expect(s.below, `${label}: ${s.name} sits on the HUD's bottom edge`).toBeGreaterThanOrEqual(6)
  }
  // The outer stages keep clear of the rounded corners (their rails would be cut).
  expect(m.stages[0]!.left, `${label}: first stage`).toBeGreaterThanOrEqual(m.radius / 2)
  expect(m.stages[4]!.right, `${label}: last stage`).toBeGreaterThanOrEqual(m.radius / 2)
}

async function expectNoSidewaysScroll(page: Page, label: string) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(extra, `${label}: page wider than the screen`).toBeLessThanOrEqual(0)
}

for (const [width, height] of [[1280, 900], [768, 1024], [390, 844]] as const) {
  test(`Exp1 four-cup layout at ${width}×${height}: whole stage track, one progress story, no sideways scroll [regression]`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('#/experiment/corrosion-exposure')
    await expectStageTrackFits(page, 'mix')

    // The strip above and the count below the cups tell the same story.
    const strip = page.locator('.labframe-objective-strip')
    const below = page.locator('.fourcup-next [role="status"]')
    await page.getByRole('button', { name: 'Cup 1: add Water' }).click()
    await page.getByRole('button', { name: 'Continue to prediction' }).click()
    await expect(strip).toContainText('1 of 4 different guide mixes ready.')
    await page.getByRole('button', { name: 'Fill the guide’s four cups' }).click()
    await expect(below).toHaveText('4 of 4 different guide mixes ready.')
    await expect(strip).not.toContainText(/[0-3] of 4/)
    await expect(strip).not.toContainText('Set up the apparatus')
    await expectNoSidewaysScroll(page, 'mix')

    await page.getByRole('button', { name: 'Continue to prediction' }).click()
    await expectStageTrackFits(page, 'predict')
    await page.getByLabel('Water', { exact: true }).check()
    await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()
    // Nothing has run or been saved yet: the strip must not say a trial ran.
    await expect(strip).not.toContainText('The trial has run')
    await toGuideLook(page)
    await expectStageTrackFits(page, 'compare')
    await expectNoSidewaysScroll(page, 'compare with the side-by-side table')
  })
}

test('Exp1 four-cup evidence: past looks are locked, and Break the ACME changes nothing saved [regression]', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await startComparison(page)
  await page.getByLabel('Cup 2 note, Initial look').fill('TEST: grey wool')
  await toGuideLook(page)
  // Back at the initial look the notes can be read but not changed, and the page says why.
  await page.locator('.fourcup-clock').getByRole('button', { name: 'Initial look' }).click()
  await expect(page.getByText('The clock has moved past the Initial look, so these notes are locked.', { exact: false })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Cup 2 note, Initial look' })).toHaveCount(0)
  await expect(page.locator('.fourcup-cup[data-cup="2"] .fourcup-note')).toContainText('TEST: grey wool')
  await expect(page.getByRole('button', { name: 'I could not tell for the blank cups' })).toHaveCount(0)
  await page.locator('.fourcup-clock').getByRole('button', { name: '15–20-minute look' }).click()
  await page.getByRole('button', { name: 'Save this comparison as evidence' }).click()
  await expect(page.locator('.labframe-requirements li')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Save this comparison as evidence' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect.poll(() => storedExp1(page)).toContain('"complete"')
  const done = await storedExp1(page)

  await page.getByRole('button', { name: /^2\. Break the ACME/ }).click()
  // The strip no longer repeats the comparison's "now explain" message.
  await expect(page.locator('.labframe-feedback')).toHaveText('')
  await expect(page.getByText(/made-up practice cases/)).toBeVisible()
  await page.getByRole('button', { name: /^Extra salt/ }).click()
  await page.getByRole('button', { name: /^Barrier coating/ }).click()
  await page.getByRole('button', { name: 'Next scenario' }).click()
  await page.getByRole('button', { name: /^Insulating washer/ }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  expect(await storedExp1(page), 'Break the ACME saves nothing').toEqual(done)
})

test('Exp1 four-cup: no bench switch after mixing, water + peroxide + salt is not cup 4, close-up focus, undo keeps notes [regression]', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/corrosion-exposure')
  const oneCup = page.getByRole('button', { name: 'Test one cup at a time instead' })
  await page.getByRole('button', { name: 'Fill the guide’s four cups' }).click()

  // Adding water to cup 4 makes it a non-guide mix: it no longer counts as cup 4.
  const cup4 = page.getByRole('group', { name: 'Cup 4', exact: true })
  await cup4.getByRole('button', { name: 'H₂O Water' }).click()
  await expect(page.locator('.fourcup-cup[data-cup="4"]')).toContainText('Use water or hydrogen peroxide, not both.')
  await expect(page.locator('.fourcup-next [role="status"]')).toHaveText('3 of 4 different guide mixes ready.')
  await cup4.getByRole('button', { name: 'H₂O Water' }).click()

  await expect(oneCup).toBeVisible()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  // From the prediction on, the one-cup bench is out of reach: no predicting after seeing results.
  await expect(oneCup).toHaveCount(0)
  await page.getByLabel('Water', { exact: true }).check()
  await page.getByRole('button', { name: 'Start the clock for all four cups' }).click()
  await expect(oneCup).toHaveCount(0)
  await page.getByLabel('Cup 1 note, Initial look').fill('TEST: grey wool')
  await toGuideLook(page)
  await expect(oneCup).toHaveCount(0)

  // Look closer moves focus into the close-up and back to the cup's button on close.
  await page.getByRole('button', { name: 'Look closer at cup 2' }).click()
  await expect(page.getByRole('heading', { name: 'Cup 2 up close: Salt water' })).toBeFocused()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Look closer at cup 2' })).toBeFocused()

  // Undo after saving brings back the comparison with its notes, still past mixing.
  await page.getByRole('button', { name: 'Save this comparison as evidence' }).click()
  await expect(page.locator('.labframe-requirements li')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo last change' }).click()
  await expect(page.locator('.fourcup-clock [aria-current="step"]')).toHaveText('15–20-minute look')
  await expect(page.locator('.fourcup-table-wrap')).toContainText('TEST: grey wool')
  await expect(page.getByRole('button', { name: 'Save this comparison as evidence' })).toBeVisible()
  await expect(oneCup).toHaveCount(0)
})

test('Exp1 one-cup: without the 15–20-minute note, Continue, Explain and the 24-hour look are refused in words [regression]', async ({ page }) => {
  const owed = 'Write your note for the 15–20-minute look and press “Show the guide example” first. Then you can move on.'
  const guide = 'Extensive visible reaction and disintegration in the example'
  await page.goto('#/experiment/corrosion-exposure')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await openOneCupBench(page)
  await runLiquid(page, 'peroxideSalt', 'Hydrogen peroxide + salt')
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await page.getByLabel('I could not tell').check()
  await page.getByRole('button', { name: 'Record observation' }).click()
  // Before the look, Continue says to move the clock there first.
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText(
    'Move the clock to the 15–20-minute look first. Write your note there, then press “Show the guide example”.',
  )
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()

  // Continue is refused and says what is missing; there is no route to Explain.
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.labframe-feedback')).toHaveText(owed)
  await expect(page.getByRole('button', { name: 'Explain your results' })).toHaveCount(0)
  await expect(page.locator('.labframe-recap')).toHaveCount(0)

  // The clock cannot pass the 15–20-minute look either.
  const later = page.getByRole('button', { name: 'Move the clock to 24-hour look (optional)' })
  await expect(later).toHaveAttribute('aria-disabled', 'true')
  await later.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.labframe-feedback')).toHaveText(owed)
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()

  // The guide example is nowhere on the page: not the bench table, the evidence drawer or Ama.
  await expect(page.getByText(guide)).toHaveCount(0)
  const drawer = page.getByRole('button', { name: 'Show evidence', exact: true })
  if (await drawer.count()) await drawer.click()
  await expect(page.locator('.labframe-checkpoints')).not.toContainText(guide)
  await expect(page.locator('body')).not.toContainText(guide)

  // After the note and the reveal, Continue and Explain work.
  await page.getByRole('textbox', { name: /What you noticed at 15–20 minutes/ }).fill('TEST: the wool is falling apart')
  await page.getByRole('button', { name: 'Show the guide example' }).click()
  await expect(page.getByRole('cell', { name: guide })).toBeVisible()
  await expect(later).not.toHaveAttribute('aria-disabled', 'true')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await expect(page.locator('.labframe-recap')).toContainText(guide)
})
