import { expect, test, type Locator, type Page } from '@playwright/test'

const LINE_1 = 'My new propeller is copper.'
const LINE_2 = "Two metals, one sea."
const LINE_3 = "Can you test it on the bench?"

/** Reads the saved progress straight from IndexedDB, so tests wait on the save and not on a timer. */
async function savedStatus(page: Page): Promise<string | null> {
  return page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => resolve(null)
        open.onsuccess = () => {
          const idb = open.result
          if (!idb.objectStoreNames.contains('progress')) return resolve(null)
          const all = idb.transaction('progress').objectStore('progress').getAll()
          all.onerror = () => resolve(null)
          all.onsuccess = () => {
            idb.close()
            resolve((all.result[0] as { status?: string } | undefined)?.status ?? null)
          }
        }
      }),
  )
}

test('the brief plays three lines, advances on tap and Enter, and Skip ends it', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Kojo, worried' })).toBeVisible()
  const line = page.locator('[aria-live="polite"]')
  await expect(line).toContainText(LINE_1)

  // Tap the speech panel.
  await page.locator('.scene-panel').click({ position: { x: 20, y: 20 } })
  await expect(line).toContainText(LINE_2)
  await expect(page.getByRole('img', { name: 'Kojo, thinking' })).toBeVisible()

  // Enter advances to the last line, where the button says Done.
  await page.keyboard.press('Enter')
  await expect(line).toContainText(LINE_3)
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible()

  // Skip ends the scene at once (a fresh visit, so we can skip from line 1).
  await page.goto('#/')
  await page.evaluate(() => indexedDB.deleteDatabase('rust-coast'))
  await page.goto('#/mission/shipyard')
  await page.reload()
  await expect(line).toContainText(LINE_1)
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
})

test('Escape skips the brief', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
})

async function savedDialYears(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => resolve(0)
        open.onsuccess = () => {
          const idb = open.result
          if (!idb.objectStoreNames.contains('progress')) return resolve(0)
          const all = idb.transaction('progress').objectStore('progress').getAll()
          all.onerror = () => resolve(0)
          all.onsuccess = () => {
            idb.close()
            const m = /"dialYears":([0-9.e+-]+)/.exec(JSON.stringify(all.result[0] ?? {}))
            resolve(m ? Number(m[1]) : 0)
          }
        }
      }),
  )
}

test('the shipyard mission keeps its step after a reload', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('in-progress')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
})

test('an unknown mission offers a way back', async ({ page }) => {
  await page.goto('#/mission/nope')
  await expect(page.getByText("We couldn't find that mission.")).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toBeVisible()
})

// ---- The lab bench (setup step) ----

/** Skips the brief and the tutorial to land on the lab bench. */
async function openBench(page: Page) {
  await page.goto('#/mission/shipyard')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await page.getByRole('button', { name: 'Skip tutorial' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
}

async function drag(page: Page, from: Locator, to: Locator) {
  await from.scrollIntoViewIfNeeded()
  await to.scrollIntoViewIfNeeded()
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
}

const volts = (page: Page) => page.getByTestId('voltage')

async function expectFeCuReading(page: Page) {
  await expect
    .poll(async () => {
      const v = parseFloat((await volts(page).textContent()) ?? '')
      return v >= 0.31 && v <= 0.34
    })
    .toBe(true)
}

test('builds steel–copper by dragging and the voltmeter reads 0.31–0.34 V', async ({ page }) => {
  await openBench(page)
  await expect(volts(page)).toHaveText('—')
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await drag(page, page.getByRole('button', { name: 'Steel', exact: true }), page.getByRole('button', { name: /^Left slot/ }))
  await drag(page, page.getByRole('button', { name: 'Copper', exact: true }), page.getByRole('button', { name: /^Right slot/ }))
  await expect(page.getByRole('button', { name: 'Left slot: steel' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Right slot: copper' })).toBeVisible()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expectFeCuReading(page)
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled()
})

test('builds it by tapping only', async ({ page }) => {
  await openBench(page)
  await page.getByRole('button', { name: 'Steel', exact: true }).click()
  await page.getByRole('button', { name: /^Left slot/ }).click()
  await page.getByRole('button', { name: 'Copper', exact: true }).click()
  await page.getByRole('button', { name: /^Right slot/ }).click()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expectFeCuReading(page)
})

test('builds it with the keyboard only', async ({ page }) => {
  await openBench(page)
  const press = async (name: string | RegExp) => {
    const target = page.getByRole('button', { name, exact: typeof name === 'string' })
    await target.focus()
    await page.keyboard.press('Enter')
  }
  await press('Steel')
  await expect(page.getByRole('button', { name: 'Steel', exact: true })).toHaveAttribute('aria-pressed', 'true')
  // Escape puts it down again.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Steel', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await press('Steel')
  await press(/^Left slot/)
  await press('Copper')
  await press(/^Right slot/)
  await press('Clip the wire to the left metal')
  await press('Clip the wire to the right metal')
  await expectFeCuReading(page)
})

test('reads 0 V and says the circuit is open when a clip is removed', async ({ page }) => {
  await openBench(page)
  await page.getByRole('button', { name: 'Steel', exact: true }).click()
  await page.getByRole('button', { name: /^Left slot/ }).click()
  await page.getByRole('button', { name: 'Copper', exact: true }).click()
  await page.getByRole('button', { name: /^Right slot/ }).click()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expectFeCuReading(page)
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expect(volts(page)).toHaveText('—')
  await expect(page.getByText('No reading: the circuit is open').first()).toBeAttached()
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
})

// ---- The time dial (run step) ----

/** Builds a pair on the bench by tapping: both metals in, both clips on. */
async function buildPair(page: Page, left: string, right: string) {
  await page.getByRole('button', { name: left, exact: true }).click()
  await page.getByRole('button', { name: /^Left slot/ }).click()
  await page.getByRole('button', { name: right, exact: true }).click()
  await page.getByRole('button', { name: /^Right slot/ }).click()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
}

/** Builds steel–copper, locks in a prediction and lands on the run step with the dial showing. */
async function openRun(page: Page, guess: 'Steel' | 'Copper' = 'Steel') {
  await openBench(page)
  await buildPair(page, 'Steel', 'Copper')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('radio', { name: guess }).check()
  await page.getByRole('button', { name: 'Lock in my prediction' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('slider', { name: 'Time in the water' })).toBeVisible()
}

/** As openRun, then on to the observe step. */
async function openObserve(page: Page, guess: 'Steel' | 'Copper' = 'Steel') {
  await openRun(page, guess)
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
}

const dial = (page: Page) => page.getByRole('slider', { name: 'Time in the water' })

async function turnDial(page: Page, key: string, times = 1) {
  await dial(page).focus()
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}

test('turning the dial to 1 year rusts the steel strip and not the copper', async ({ page }) => {
  await openRun(page)
  await expect(page.locator('.strip-rust')).toHaveCount(0)
  await turnDial(page, 'PageUp', 6) // 0.6 of the way round is about a year
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await expect(page.getByText(/^steel strip: \d+ percent eaten away/)).toBeAttached()
  await expect(page.getByText(/^copper strip:/)).toHaveCount(0)
  await expect(page.locator('.strip-rust')).toHaveCount(1)
})

test('unclipping a wire does not make rust disappear', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'End')
  await turnDial(page, 'PageDown') // about 19 years
  await expect(page.locator('.strip-rust')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click() // opens the circuit
  await expect(page.getByText('No reading: the circuit is open').first()).toBeAttached()
  // Open, the steel corrodes on its own and keeps its rust.
  await expect(page.getByText(/^steel strip: \d+ percent eaten away/)).toBeAttached()
  await expect(page.getByRole('button', { name: 'Left slot: steel' }).locator('.strip-rust')).toHaveCount(1)
  await expect(page.locator('.strip-rust')).toHaveCount(1)
})

test('only steel shows rust; copper stays clean open or closed', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'End')
  for (const reclip of [false, true]) {
    if (reclip) await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
    await expect(page.getByRole('button', { name: 'Right slot: copper' }).locator('.strip-rust')).toHaveCount(0)
    await expect(page.getByText(/^copper strip:/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Left slot: steel' }).locator('.strip-rust')).toHaveCount(1)
  }
})

test('the dial works with arrow keys and says the time in words', async ({ page }) => {
  await openRun(page)
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 day')
  await turnDial(page, 'End')
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '50 years')
  await turnDial(page, 'PageDown')
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '19 years')
  await turnDial(page, 'Home')
  await turnDial(page, 'ArrowRight', 50)
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '4 months')
  await expect(dial(page)).toHaveAttribute('aria-valuenow', '0.5')
  await turnDial(page, 'ArrowLeft', 10)
  await expect(dial(page)).toHaveAttribute('aria-valuenow', '0.4')
})

test('the dial keeps its place after a reload and See what happened keeps the rust', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'PageUp', 6)
  await expect.poll(() => savedDialYears(page)).toBeGreaterThan(0.5)
  await page.reload()
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('slider')).toHaveCount(0)
  // After a reload the clips are off, so the steel rusts on its own, but it is still rusty.
  await expect(page.getByText(/^steel strip: \d+ percent eaten away/)).toBeAttached()
})

test('the sky sweeps through the phases as the dial turns', async ({ page }) => {
  await openRun(page)
  const sky = page.locator('.sky')
  await expect(sky).toHaveAttribute('data-phase', 'morning')
  await turnDial(page, 'ArrowRight', 2) // 0.02 × 40 turns = 0.8 of a day
  await expect(sky).toHaveAttribute('data-phase', 'night')
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('with reduced motion the sky does not sweep', async ({ page }) => {
    await openRun(page)
    const sky = page.locator('.sky')
    await expect(sky).toHaveAttribute('data-phase', 'noon')
    await turnDial(page, 'ArrowRight', 2) // a small move: no fade
    await expect(sky).toHaveAttribute('data-phase', 'noon')
    await expect(sky).toHaveAttribute('data-fades', '0')
    await turnDial(page, 'PageUp', 2) // more than 0.05: one fade
    await expect(sky).toHaveAttribute('data-phase', 'noon')
    await expect(sky).toHaveAttribute('data-fades', '1')
    await expect(page.locator('.sky-fade')).toBeAttached()
  })
})

// ---- Predict, observe and explain ----

test('predicting copper is marked wrong without blame, and the record shows 0 of 1', async ({ page }) => {
  await openObserve(page, 'Copper')
  await expect(page.getByText('Your prediction was wrong this time.')).toBeVisible()
  await expect(page.getByText("Steel is the anode: it's more active than copper.")).toBeVisible()
  await expect(page.getByText('Engineers test because they can be wrong.')).toBeVisible()
  await expect(page.getByText('Predictions right: 0 of 1')).toBeVisible()
  await expect(page.getByText(/your fault|you failed|mistake|bad guess/i)).toHaveCount(0)
})

test('predicting steel is marked right', async ({ page }) => {
  await openObserve(page, 'Steel')
  await expect(page.getByText('Your prediction was right.')).toBeVisible()
  await expect(page.getByText('Engineers test because they can be wrong.')).toHaveCount(0)
  await expect(page.getByText('Predictions right: 1 of 1')).toBeVisible()
})

test('a wrong explanation shows the hint and stays; the right one moves on', async ({ page }) => {
  await openObserve(page)
  await page.getByRole('button', { name: 'Explain it' }).click()
  const q1 = page.getByText('Why did the steel corrode and not the copper?')
  await expect(q1).toBeVisible()
  await page.getByRole('radio', { name: 'Copper is a stronger metal' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Look at which metal the electrons left in the drop.' })).toBeVisible()
  await expect(q1).toBeVisible()
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('How do the electrons get from the steel to the copper?')).toBeVisible()
  await expect(page.getByText('Look at which metal the electrons left in the drop.')).toHaveCount(0)
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
})

test('a Sn–Cu pair is never marked right or wrong', async ({ page }) => {
  await openBench(page)
  await buildPair(page, 'Tin', 'Copper')
  // Tin and copper are not the mission pair, so Next stays off, but a prediction can still be tried.
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await expect(page.getByText(/no wrong answer here|too close to call/)).toBeVisible()
  await page.getByRole('radio', { name: 'Tin' }).check()
  await page.getByRole('button', { name: 'Lock in my prediction' }).click()
  await expect(page.getByText(/^Locked in: tin/)).toBeVisible()
  await expect(page.getByText(/prediction was (right|wrong)|Predictions right/)).toHaveCount(0)
})

// ---- The drop dive (from observe) ----

test('tapping the drop dives in and shows the anode reaction, Back returns focus to the drop', async ({ page }) => {
  await openObserve(page)
  const drop = page.getByRole('button', { name: 'Look inside the drop' })
  await drop.click()
  const dive = page.getByRole('dialog', { name: 'Inside the drop' })
  await expect(dive).toBeVisible()
  await expect(dive.getByText('Fe → Fe²⁺ + 2e⁻')).toBeVisible()
  await expect(dive.getByText('O₂ + 2H₂O + 4e⁻ → 4OH⁻')).toBeVisible()
  await page.getByRole('button', { name: 'Back to the bench' }).click()
  await expect(dive).toHaveCount(0)
  await expect(drop).toBeFocused()
})

test('the dive with an open circuit says so, and Escape closes it', async ({ page }) => {
  await openObserve(page)
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  const drop = page.getByRole('button', { name: 'Look inside the drop' })
  await drop.click()
  const dive = page.getByRole('dialog', { name: 'Inside the drop' })
  await expect(dive.locator('.atom-view__live')).toHaveText(
    'The circuit is open, so no electrons flow through the wire to the other metal. The iron still corrodes slowly on its own in salt water.',
  )
  await page.keyboard.press('Escape')
  await expect(dive).toHaveCount(0)
  await expect(drop).toBeFocused()
})

test.describe('the dive with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('with reduced motion the dive fades instead of expanding', async ({ page }) => {
    await openObserve(page)
    await page.getByRole('button', { name: 'Look inside the drop' }).click()
    const dive = page.getByTestId('dive')
    await expect(dive).toBeVisible()
    await expect.poll(() => dive.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    expect(await dive.evaluate((el) => getComputedStyle(el).clipPath)).toBe('none')
  })
})

// ---- Fix the boat ----

/** From the start to the fix step, answering both explain questions right. */
async function openFix(page: Page) {
  await openObserve(page)
  await page.getByRole('button', { name: 'Explain it' }).click()
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
}

async function chooseAnodes(page: Page, metal: 'Zinc' | 'Aluminium' | 'Magnesium', count: number) {
  await page.getByRole('radio', { name: new RegExp(`^${metal}`) }).check()
  const more = page.getByRole('button', { name: 'Add an anode' })
  for (let i = 1; i < count; i++) await more.click()
  await expect(page.getByTestId('anode-count')).toHaveText(`${count} ${count === 1 ? 'anode' : 'anodes'}`)
}

const fastForward = (page: Page) => page.getByRole('button', { name: 'Fast-forward 20 years' })
const failedYears = (page: Page) => page.getByTestId('result').getByText(/^The hull failed after \d+ years?$/)

async function failedAfter(page: Page): Promise<number> {
  const text = await failedYears(page).innerText()
  return Number(/(\d+)/.exec(text)![1])
}

test.describe('fix the boat, with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('no fix: fast-forward shows the hull failing before 20 years', async ({ page }) => {
    await openFix(page)
    await fastForward(page).click()
    await expect(failedYears(page)).toBeVisible()
    expect(await failedAfter(page)).toBeLessThan(20)
    await expect(page.getByTestId('result').getByRole('img', { name: /100 percent eaten away/ })).toBeVisible()
  })

  test('enough aluminium anodes within budget: the hull survives', async ({ page }) => {
    await openFix(page)
    await chooseAnodes(page, 'Aluminium', 2)
    await expect(page.getByText('Spent 80 of 100')).toBeVisible()
    await expect(page.getByText(/Over budget/)).toHaveCount(0)
    await fastForward(page).click()
    await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
    await expect(page.getByText('Spent 80 of 100')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByTestId('result')).toHaveCount(0)
  })

  test('over budget still runs, and the meter says over budget in words', async ({ page }) => {
    await openFix(page)
    await chooseAnodes(page, 'Zinc', 3)
    await expect(page.getByText('Spent 120 of 100')).toBeVisible()
    await expect(page.getByText('Over budget by 20')).toBeVisible()
    await fastForward(page).click()
    await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
    await expect(page.getByText('Over budget by 20')).toBeVisible()
  })

  test('paint alone fails sooner than doing nothing', async ({ page }) => {
    await openFix(page)
    await fastForward(page).click()
    const none = await failedAfter(page)
    await page.getByRole('button', { name: 'Try a different fix' }).click()
    await page.getByRole('checkbox', { name: /^Paint the hull/ }).check()
    await fastForward(page).click()
    expect(await failedAfter(page)).toBeLessThan(none)
  })

  test('the failure card comes before the failure scene, and Continue plays it', async ({ page }) => {
    await openFix(page)
    await fastForward(page).click()
    await expect(failedYears(page)).toBeVisible()
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByTestId('result')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  })
})

test('with normal motion the fast-forward animates and then finishes', async ({ page }) => {
  await openFix(page)
  await chooseAnodes(page, 'Aluminium', 2)
  await fastForward(page).click()
  // Inputs are locked while it runs.
  await expect(page.getByRole('radio', { name: /^Zinc/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Add an anode' })).toBeDisabled()
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
})

// ---- Payoff ----

/** From the fix step: two aluminium anodes, fast-forward, and Next on the result card. */
async function solveWithinBudget(page: Page) {
  await chooseAnodes(page, 'Aluminium', 2)
  await fastForward(page).click()
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()
}

const restoredHull = (page: Page) => page.getByRole('img', { name: /0 percent eaten away/ })

test('success restores the boat, shows the career card and three stars, and Explore shows the shipyard solved', async ({ page }) => {
  await openFix(page)
  await solveWithinBudget(page)

  // 1. The boat restores. Next is there at once; the animation never blocks.
  await expect(page.getByRole('heading', { level: 1, name: 'The boat is restored' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled()
  await expect.poll(() => page.locator('svg.boat').getAttribute('data-level')).toBe('0.00')
  await expect(restoredHull(page)).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  // 2. The success scene, with the anodes credited.
  await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(page.locator('[aria-live="polite"]')).toContainText("Twenty years and the hull's still sound.")
  await page.locator('.scene-panel').click({ position: { x: 20, y: 20 } })
  await expect(page.locator('[aria-live="polite"]')).toContainText("The anodes gave themselves up so the steel didn't have to.")
  await page.getByRole('button', { name: 'Skip' }).click()

  // 3. The career card, the stars and the record.
  const card = page.getByRole('region', { name: 'Career card: Marine engineer' })
  await expect(card).toBeVisible()
  await expect(card.getByText('What they do')).toBeVisible()
  await expect(card.getByText('What they studied')).toBeVisible()
  await expect(card.getByText('Did you know?')).toBeVisible()
  await expect(card.getByText('Corrosion costs the world more than $2.5 trillion every year.')).toBeVisible()
  await expect(card.getByRole('link')).toHaveCount(3)
  await expect(card.getByRole('link').first()).toHaveAttribute('href', /^https:\/\/www\.bls\.gov\//)
  await expect(page.getByText('3 of 3 stars: solved, within budget, explained first time')).toBeVisible()
  await expect(page.getByText('Predictions right: 1 of 1')).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('solved')

  // Explore shows it.
  await page.getByRole('link', { name: 'Back to Explore' }).click()
  await expect(page.getByRole('link', { name: 'Go to the shipyard' })).toBeVisible()
  const status = page.locator('main p', { hasText: 'Go to the shipyard' })
  await expect(status).toContainText('Solved')
  await expect(status).toContainText('3 of 3 stars')
})

test('reopening a solved mission in the same session goes straight to the career card', async ({ page }) => {
  await openFix(page)
  await solveWithinBudget(page)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expect.poll(() => savedStep(page)).toBe('payoff')
  await page.getByRole('link', { name: 'Back to Explore' }).click()
  await page.getByRole('link', { name: /shipyard/i }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'The boat is restored' })).toHaveCount(0)
})

test('failure plays the failure scene and returns to the bench', async ({ page }) => {
  await openFix(page)
  await fastForward(page).click()
  await expect(failedYears(page)).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(page.locator('[aria-live="polite"]')).toContainText("That hull didn't make it.")
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
})

test.describe('payoff with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the restored boat appears with a short fade, not an animated level', async ({ page }) => {
    await openFix(page)
    await solveWithinBudget(page)
    await expect(page.locator('svg.boat')).toHaveAttribute('data-level', '0.00')
    await expect(page.getByTestId('restore-stage')).toHaveAttribute('data-motion', 'fade')
  })
})


// ---- The 60-second tutorial ----

/** Reads one field of the first progress record or the tutorial flag straight from IndexedDB. */
async function idbRead<T>(page: Page, store: 'progress' | 'meta', pick: string): Promise<T | null> {
  return page.evaluate(
    ([st, fn]) =>
      new Promise<unknown>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => resolve(null)
        open.onsuccess = () => {
          const idb = open.result
          if (!idb.objectStoreNames.contains(st!)) return resolve(null)
          const all = idb.transaction(st!).objectStore(st!).getAll()
          all.onerror = () => resolve(null)
          all.onsuccess = () => {
            idb.close()
            resolve(new Function('rows', `return (${fn})(rows)`)(all.result))
          }
        }
      }),
    [store, pick],
  ) as Promise<T | null>
}
const tutorialSaved = (page: Page) =>
  idbRead<boolean>(page, 'meta', '(rows) => rows.some((r) => String(r.key).startsWith("tutorialDone") && r.value === true)')
const savedStep = (page: Page) => idbRead<string>(page, 'progress', '(rows) => rows[0]?.checkpoint?.state?.step ?? null')
const savedPredictionCount = (page: Page) => idbRead<number>(page, 'progress', '(rows) => rows[0]?.predictions?.length ?? -1')

const coach = (page: Page) => page.getByTestId('coach')

test('the tutorial teaches place, clip and dial, and finishes by doing them', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Skip tutorial' })).toBeVisible()

  // 1. Place. The hint names drag, tap and keyboard, and the dial is not out yet.
  await expect(coach(page)).toContainText('Place the steel in the beaker')
  await expect(coach(page)).toContainText('Drag')
  await expect(coach(page)).toContainText('tap')
  await expect(coach(page)).toContainText('keyboard')
  await expect(page.getByRole('slider', { name: 'Time in the water' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Steel', exact: true }).click()
  await expect(coach(page)).toContainText('Place the steel in the beaker') // holding is not placing
  await page.getByRole('button', { name: /^Left slot/ }).click()

  // 2. Clip.
  await expect(coach(page)).toContainText('Clip a wire to it')
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()

  // 3. Dial. It appears now, and turning it finishes the step.
  await expect(coach(page)).toContainText('Turn the time dial')
  await expect(page.getByRole('slider', { name: 'Time in the water' })).toBeVisible()
  await dial(page).focus()
  await page.keyboard.press('PageUp')
  await expect(coach(page)).toContainText('You can place, clip and turn time')
  await expect(page.getByRole('button', { name: 'Start the mission' })).toBeFocused()

  // Finishing resets the bench and starts the mission proper.
  await page.getByRole('button', { name: 'Start the mission' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Left slot: empty' })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Time in the water' })).toHaveCount(0)
  await expect(page.getByTestId('coach')).toHaveCount(0)
  await expect.poll(() => tutorialSaved(page)).toBe(true)
})

test('skip ends it, and it does not come back', async ({ page }) => {
  await openBench(page)
  await expect.poll(() => tutorialSaved(page)).toBe(true)
  await expect.poll(() => savedStep(page)).toBe('setup')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toHaveCount(0)
})

test('a second visit skips it', async ({ page }) => {
  await openBench(page)
  await expect.poll(() => tutorialSaved(page)).toBe(true)
  // Forget the mission's progress but not the fact that the tour was done.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onsuccess = () => {
          const tx = open.result.transaction('progress', 'readwrite')
          tx.objectStore('progress').clear()
          tx.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
  )
  await page.goto('#/')
  await page.goto('#/mission/shipyard')
  await page.reload()
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
})

// ---- Reset and play again ----

test('reset experiment clears the bench and keeps the prediction record', async ({ page }) => {
  await openRun(page)
  await expect.poll(() => savedPredictionCount(page)).toBe(1)
  const reset = page.getByRole('button', { name: 'Reset experiment' })
  await reset.click()
  await expect(page.getByText('Start the experiment again? Your predictions so far are kept.')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeFocused()

  // Keep going closes it and changes nothing.
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByText('Start the experiment again?')).toHaveCount(0)
  await expect(dial(page)).toBeVisible()

  await reset.click()
  await page.getByRole('button', { name: 'Yes, start again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Left slot: empty' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Right slot: empty' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clip the wire to the left metal' })).toBeDisabled()
  await expect.poll(() => savedStep(page)).toBe('setup')
  expect(await savedPredictionCount(page)).toBe(1)
  // It is on the setup step too.
  await expect(page.getByRole('button', { name: 'Reset experiment' })).toBeVisible()
})

test('a solved mission reopens at the career card', async ({ page }) => {
  await openFix(page)
  await solveWithinBudget(page)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('solved')
  await expect.poll(() => savedStep(page)).toBe('payoff')
  await page.reload()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'The boat is restored' })).toHaveCount(0)
})

test('play again returns to the bench and keeps the stars', async ({ page }) => {
  await openFix(page)
  await solveWithinBudget(page)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByText('3 of 3 stars: solved, within budget, explained first time')).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('solved')
  await page.getByRole('button', { name: 'Play again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Left slot: empty' })).toBeVisible()
  await expect.poll(() => savedStep(page)).toBe('setup')
  expect(await savedStatus(page)).toBe('solved')
  await page.goto('#/')
  const status = page.locator('main p', { hasText: 'Go to the shipyard' })
  await expect(status).toContainText('Solved')
  await expect(status).toContainText('3 of 3 stars')
})

test('confirming a reset from setup closes the question and clears the bench', async ({ page }) => {
  await openBench(page)
  await page.getByRole('button', { name: 'Steel', exact: true }).click()
  await page.getByRole('button', { name: /^Left slot/ }).click()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await expect(page.getByRole('button', { name: 'Left slot: steel' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset experiment' }).click()
  await page.getByRole('button', { name: 'Yes, start again' }).click()
  await expect(page.getByText('Start the experiment again?')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reset experiment' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Left slot: empty' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clip the wire to the left metal' })).toBeDisabled()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeFocused()
})
