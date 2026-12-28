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
import AxeBuilder from '@axe-core/playwright'
import { nextCondition, openSimpleVersion, recordNotes, runCondition } from './labRun.ts'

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
  await expect(page.getByRole('heading', { name: /reference order/i })).toHaveCount(0)
  await setSequence(page, ORDER_WANTED)
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.locator('[data-feedback-for="displacement-order"]')).toContainText(
    'The reference order is Mg, Al, Zn, Fe, Sn, Pb against copper.',
  )
  await expect(page.locator('[data-feedback-for="displacement-order"]')).toContainText('other tests put tin first')
  // Tried: the reference order now appears, .
  await expect(page.getByRole('heading', { name: /Reference order in copper sulfate/ })).toBeVisible()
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
  await openSimpleVersion(page)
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
  await expect(page.getByRole('heading', { name: /reference order/i })).toHaveCount(0)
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
  await expect(page.getByRole('cell', { name: 'Little visible change in the time we watched' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: /reference order/i })).toHaveCount(0)
  await expect(page.locator('.labframe-requirements')).toHaveText(/Answer the explanation questions/)
  await expect(page.locator('.labframe-requirements')).not.toContainText('Lead')
  await page.getByRole('button', { name: 'Explain your results' }).click()
  await answerAll(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  // After the ranking: the cKit reference order with the recorded outcomes and the Cu reference.
  await expect(page.getByRole('heading', { name: /Reference order in copper sulfate/ })).toBeVisible()
  await expect(page.locator('[data-compare-metal="Mg"]')).toContainText('1. Mg — Magnesium')
  await expect(page.locator('[data-compare-metal="Cu"]')).toContainText('Copper reference — no displacement')
  // Optional redox diagram after discovery: text points, static SVG on toggle.
  await expect(page.getByText(/Electrons are handed over at the metal surface/)).toBeVisible()
  await page.getByRole('button', { name: 'Show the electron handover diagram' }).click()
  await expect(page.getByTestId('exp2-redox-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the electron handover diagram' }).click()
  await expect(page.getByTestId('exp2-redox-diagram-svg')).toHaveCount(0)
})

test('Exp2 foundry: work to payday by drag, tap and keyboard, and the lab completes once', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  const main = page.getByRole('main')
  const tap = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const check = async (step: string, early = false) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), step).toEqual([])
    const text = await main.innerText()
    expect(text, step).not.toMatch(/guide/i)
    // The hidden metal stays hidden until the learner finds it.
    if (early) expect(text, step).not.toMatch(/copper|sulfate/i)
  }
  const drag = async (from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) => {
    const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!]
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x, a.y - 30, { steps: 4 })
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 })
    await page.mouse.up()
  }
  await expect(page.locator('.voyage-stage[data-status="ready"]')).toBeVisible()
  await check('clean', true)
  await tap('Scrub the strips with steel wool')

  const metals = ['Aluminium', 'Iron nail', 'Lead', 'Magnesium', 'Tin', 'Zinc']
  const strip = (m: string) => page.getByRole('button', { name: new RegExp(`${m}: Pick up`, 'i') })
  await drag(strip('Aluminium'), page.locator('[data-drop="tube:0"]'))
  await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
  // A drop outside every tube changes nothing.
  await drag(strip('Zinc'), page.locator('.voyage-title'))
  await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
  await strip('Iron nail').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Iron nail picked up. Now tap a tube.')).toBeVisible()
  await page.getByRole('button', { name: /Tube 2 .*put it here/ }).focus()
  await page.keyboard.press('Enter')
  for (const [i, m] of metals.entries()) if (i > 1) {
    await strip(m).click()
    await page.getByRole('button', { name: new RegExp(`Tube ${i + 1} .*put it here`) }).click()
  }
  await check('loaded', true)
  await tap('All loaded. Make predictions')
  await tap('A new coat forms on it')
  await tap('Same for the rest')
  await tap('Start the 10-minute timer')
  await expect(page.getByText('Tube 1: aluminium. Tick everything you see.')).toBeVisible({ timeout: 20_000 })
  await check('record', true)
  for (const seen of [['Reddish-brown coat', 'Blue fading', 'Slow to start'], ['Reddish-brown coat'], ['Little or no change'], ['Bubbles', 'Reddish-brown coat'], ['Cloudy liquid']]) {
    for (const x of seen) await tap(x)
    await tap('Record this tube')
  }
  // Unfinished work survives a reload.
  await page.reload()
  await tap('I could not tell')
  await expect(page.locator('.is-points dd')).toHaveText('40')
  await tap('Rank the metals')
  await expect(page.locator('.voyage-reply')).toContainText('Afua wants your own words')
  await page.getByRole('textbox', { name: /^Foundry log/ }).fill('TEST: magnesium fizzed, lead did nothing')
  await check('log', true)
  await tap('Rank the metals')

  const tube = (m: string) => page.locator('.voyage-spots').getByRole('button', { name: new RegExp(`^${m}`) })
  const slot = (n: number) => page.locator(`[data-drop="slot:${n - 1}"]`)
  await drag(tube('Magnesium'), slot(1))
  await expect(slot(1)).toContainText('Magnesium')
  for (const [i, m] of ['Zinc', 'Aluminium', 'Iron nail', 'Lead', 'Tin'].entries()) {
    await tube(m).click()
    await slot(i + 2).getByRole('button').click()
  }
  await tap('Check my ranking')
  await expect(page.locator('.voyage-reply')).toContainText('4 of 6 in the right place')
  await check('ranking', true)
  await drag(slot(3).getByRole('button'), slot(2))
  await tube('Zinc').click()
  await slot(3).getByRole('button').click()
  await tap('Check my ranking')
  // Lead above tin is accepted: the tubes cannot separate them.
  await expect(page.getByRole('heading', { name: 'There is a seventh metal' })).toBeVisible()
  await tap('Rust')
  await expect(page.locator('.voyage-reply')).toContainText('Rust needs iron')
  await tap('Copper')
  await check('hidden')
  await tap('See how it got there')
  for (let i = 0; i < 3; i++) await tap('Next')
  await check('story')
  await tap('Try some reactions')
  for (const [i, yes] of [false, true, false, true].entries()) {
    if (i === 0) {
      await tap('Yes, they react')
      await expect(page.locator('.voyage-reply')).toContainText('Not quite')
    }
    await tap(yes ? 'Yes, they react' : 'No reaction')
    if (i === 1) await check('card')
    await tap('Next')
  }
  const asked = [...EXPLAIN_LABELS, /This order ranks metals by displacing copper/]
  for (const [i, a] of asked.entries()) {
    await tap(a)
    await tap(i < asked.length - 1 ? 'Next' : 'Hand in your report')
  }
  // Payday, and no sailing: the ship belongs to Experiment 1.
  await expect(page.getByRole('heading', { name: 'Well done, intern!' })).toBeVisible()
  await expect(page.locator('.foundry-slip .is-total')).toContainText('$310')
  await expect(page.getByText('Your best: 330 points, 2 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 2 complete.')).toBeVisible()
  await expect(main).not.toContainText(/sail|harbour|captain/i)
  await check('payday')
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Play the foundry game' }).click()
  await page.getByRole('link', { name: 'Back to town' }).click()
  await expect(main.getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp2 foundry: an old or unreadable save still opens the game, never the plain version', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  await openSimpleVersion(page)
  await runCondition(page, 'mr-copper-miss-sulfate', 'mg')
  await expect(page.locator('.labframe-notebook, .labframe-checkpoints').first()).not.toContainText(/teacher guide/i)
  const plant = (value: unknown) => page.evaluate(async (v) => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
    })
    await new Promise<void>((ok) => {
      const store = db.transaction('meta', 'readwrite').objectStore('meta')
      const r = v === null ? store.delete('foundry:explore') : store.put({ key: 'foundry:explore', value: v, schemaVersion: 4 })
      r.onsuccess = () => ok()
    })
    db.close()
  }, value)
  // The first preview's record, with its sailing step, and then no record at all.
  for (const save of [{ version: 1, current: { step: 'dock', anode: 'Zn' }, best: null }, null]) {
    await plant(save)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Your first day at the foundry' })).toBeVisible()
    await expect(page.locator('.labframe-stages')).toHaveCount(0)
  }
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp2 foundry: fits a ${width}px phone and loads by touch-sized taps`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('#/experiment/mr-copper-miss-sulfate')
    await page.getByRole('button', { name: 'Scrub the strips with steel wool' }).click()
    for (const b of await page.locator('[data-drag]').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(30)
    await page.getByRole('button', { name: /Lead: Pick up/i }).click()
    await page.getByRole('button', { name: /Tube 6 .*put it here/ }).click()
    await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => v.id)).toEqual([])
  })
