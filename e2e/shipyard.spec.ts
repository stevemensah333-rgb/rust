import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect, test, waitForServiceWorker } from './helpers.ts'

const LINE_1 = 'My new propeller is copper.'
const LINE_2 = "Two metals, one sea."
const LINE_3 = "Can you test it on the bench?"

/**
 * Reads the saved progress straight from IndexedDB, so tests wait on the save and not on a timer.
 * It never creates a database (it checks the name first) and always closes its connection.
 */
async function savedStatus(page: Page): Promise<string | null> {
  return page.evaluate(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name)
    if (!names.includes('rust-coast')) return null
    return new Promise<string | null>((resolve) => {
      const open = indexedDB.open('rust-coast')
      open.onerror = () => resolve(null)
      open.onsuccess = () => {
        const idb = open.result
        const done = (v: string | null) => {
          idb.close()
          resolve(v)
        }
        if (!idb.objectStoreNames.contains('progress')) return done(null)
        const all = idb.transaction('progress').objectStore('progress').getAll()
        all.onerror = () => done(null)
        all.onsuccess = () => done((all.result[0] as { status?: string } | undefined)?.status ?? null)
      }
    })
  })
}

/** Deletes the app's database and waits until it is really gone (a blocked delete waits for open connections). */
async function deleteDatabase(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase('rust-coast')
        req.onsuccess = () => resolve()
        req.onerror = () => reject(req.error)
        req.onblocked = () => {} // stays pending until the other connections close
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
  await deleteDatabase(page)
  await page.goto('#/mission/shipyard')
  await page.reload()
  await expect(line).toContainText(LINE_1)
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
})

test('Escape skips the brief', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  // The key listener is attached in the same effect that focuses Next: wait for it, or a fast
  // press can land before the listener exists (seen once in CI on Edge).
  await expect(page.locator('.scene-next')).toBeFocused()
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
          if (!idb.objectStoreNames.contains('progress')) {
            idb.close()
            return resolve(0)
          }
          const all = idb.transaction('progress').objectStore('progress').getAll()
          all.onerror = () => {
            idb.close()
            resolve(0)
          }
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
  // Selection fills the bench, but Next correctly waits for a closed circuit.
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expectFeCuReading(page)
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled()
})

test('the tray lets a tablet scroll past it, and a drag still places a metal', async ({ page }) => {
  await openBench(page)
  const steel = page.getByRole('button', { name: 'Steel', exact: true })
  expect(await steel.evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y')
  await drag(page, steel, page.getByRole('button', { name: /^Left slot/ }))
  await expect(page.getByRole('button', { name: 'Left slot: steel' })).toBeVisible()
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

/** Builds steel–copper, submits a prediction with Next and lands on the run step. */
async function openRun(page: Page, guess: 'Steel' | 'Copper' = 'Steel') {
  await openBench(page)
  await buildPair(page, 'Steel', 'Copper')
  await page.getByRole('button', { name: 'Next' }).click()
  const next = page.getByRole('button', { name: 'Next' })
  await expect(next).toBeDisabled()
  await page.getByRole('radio', { name: guess }).check()
  await expect(next).toBeEnabled()
  await next.click()
  await expect(page.getByRole('slider', { name: 'Time in the water' })).toBeVisible()
}

/** As openRun, then on to the observe step. */
async function openObserve(page: Page, guess: 'Steel' | 'Copper' = 'Steel') {
  await openRun(page, guess)
  await turnDial(page, 'PageUp', 6)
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
  await expect(page.getByText(/^steel strip: \d+ percent of the safety margin is used up/)).toBeAttached()
  await expect(page.getByText(/^copper strip:/)).toHaveCount(0)
  await expect(page.locator('.strip-rust')).toHaveCount(1)
})

test('after setup the bench is read-only: no tray, no clips to toggle, and the circuit stays closed', async ({ page }) => {
  await openRun(page)
  await expect(page.getByRole('button', { name: 'Steel', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Metals' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Clip the wire/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^(Left|Right) slot/ })).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'The wire is clipped to the left metal' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'The wire is clipped to the right metal' })).toBeVisible()
  await expectFeCuReading(page)
  await turnDial(page, 'End')
  await expect(page.getByText('No reading: the circuit is open')).toHaveCount(0)
  await expect(page.locator('.strip-rust')).toHaveCount(1)
})

test('copper stays clean while the steel rusts', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'End')
  await expect(page.getByRole('group', { name: 'Right slot: copper' }).locator('.strip-rust')).toHaveCount(0)
  await expect(page.getByText(/^copper strip:/)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Left slot: steel' }).locator('.strip-rust')).toHaveCount(1)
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

test('See what happened asks for a dial turn first, so no one skips the run', async ({ page }) => {
  await openRun(page)
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Turn the dial first to let time pass.' })).toBeVisible()
  await expect(dial(page)).toBeVisible()
  await turnDial(page, 'PageUp')
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
})

test('the dial keeps its place after a reload and See what happened keeps the rust', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'PageUp', 6)
  await expect.poll(() => savedDialYears(page)).toBeGreaterThan(0.5)
  await page.reload()
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByText(/^steel strip: \d+ percent of the safety margin is used up/)).toBeAttached()
})

test('after a reload in observe, the circuit is still closed and the rust is unchanged', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'PageUp', 6)
  await expect.poll(() => savedDialYears(page)).toBeGreaterThan(0.5)
  await page.getByRole('button', { name: 'See what happened' }).click()
  const note = page.getByText(/^steel strip: \d+ percent of the safety margin is used up/)
  const before = await note.textContent()
  await expectFeCuReading(page)
  await expect.poll(() => savedStep(page)).toBe('observe')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
  await expectFeCuReading(page)
  await expect(page.getByText('No reading: the circuit is open')).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'The wire is clipped to the left metal' })).toBeVisible()
  await expect(note).toHaveText(before!)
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
    await turnDial(page, 'PageUp', 3) // a big change: the sky marks it with a fade, never a sweep
    await expect(dial(page)).not.toHaveAttribute('aria-valuetext', '1 day')
    await expect.poll(async () => Number(await sky.getAttribute('data-fades'))).toBeGreaterThanOrEqual(1)
    await expect(sky).toHaveAttribute('data-phase', 'noon')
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
  const q1 = page.locator('.notebook-stage').getByText('Why did the steel corrode and not the copper?')
  await expect(q1).toBeVisible()
  await page.getByRole('radio', { name: 'Copper is a stronger metal' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Look at which metal the electrons left in the drop.' })).toBeVisible()
  await expect(q1).toBeVisible()
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.locator('.notebook-stage').getByText('How do the electrons get from the steel to the copper?')).toBeVisible()
  await expect(page.getByText('Look at which metal the electrons left in the drop.')).toHaveCount(0)
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
})

// Review fix: a step change unmounts the button that had focus, so focus must land on the new heading.
test('every step change puts focus on the new heading, so keyboard and screen-reader users keep their place', async ({ page }) => {
  const press = async (name: string | RegExp) => {
    await page.getByRole('button', { name }).focus()
    await page.keyboard.press('Enter')
  }
  const headingFocused = async (name: string) => {
    const h = page.getByRole('heading', { level: 1, name })
    await expect(h).toBeFocused()
  }
  await page.goto('#/mission/shipyard')
  await press(/^Skip$/)
  await headingFocused('Quick tour')
  await press('Skip tutorial')
  await headingFocused('Lab bench')
  await buildPair(page, 'Steel', 'Copper')
  await press('Next')
  await headingFocused('Which metal will corrode?') // predict
  await page.getByRole('radio', { name: 'Steel' }).check()
  await press('Next')
  await headingFocused('Lab bench') // run
  await dial(page).focus()
  await page.keyboard.press('PageUp')
  await press('See what happened')
  await headingFocused('What happened')
  await press('Explain it')
  await headingFocused('Explain what you saw')
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await press('Check')
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await headingFocused('Explain what you saw')
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await press('Check')
  await headingFocused('Fix the boat')
})

/** On the second explain question with the right answer to the first already given. */
async function openSecondQuestion(page: Page) {
  await openObserve(page)
  await page.getByRole('button', { name: 'Explain it' }).click()
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
}

test('look again from a wrong answer reaches the drop and returns to the same question', async ({ page }) => {
  await openSecondQuestion(page)
  await page.getByRole('radio', { name: 'Through the salt water' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Ions move in the water. Electrons need metal.' })).toBeVisible()
  await page.getByRole('button', { name: 'Look again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
  await page.getByRole('button', { name: 'Look inside the drop' }).click()
  await expect(page.getByRole('dialog', { name: 'Inside the drop' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to the bench' }).click()
  await page.getByRole('button', { name: 'Explain it' }).click()
  await expect(page.getByText('Question 2 of 2')).toBeVisible()
  await expect(page.locator('.notebook-stage').getByText('How do the electrons get from the steel to the copper?')).toBeVisible()
})

test('a wrong answer given again is announced again', async ({ page }) => {
  await openSecondQuestion(page)
  const status = page.getByRole('status').filter({ hasText: 'Ions move in the water. Electrons need metal.' })
  await page.getByRole('radio', { name: 'Through the salt water' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(status).toContainText('Not quite (attempt 1).')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(status).toContainText('Not quite (attempt 2).')
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(status).toContainText('Not quite (attempt 3).')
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

test('a free pair (Zn–Fe) reveals right or wrong straight away', async ({ page }) => {
  await openBench(page)
  await buildPair(page, 'Zinc', 'Steel')
  await page.getByRole('radio', { name: 'Zinc' }).check()
  await page.getByRole('button', { name: 'Lock in my prediction' }).click()
  const reveal = page.getByTestId('predict-reveal')
  await expect(reveal).toContainText('Your prediction was right.')
  await expect(reveal).toContainText("Zinc is the anode: it's more active than steel.")
  await expect(page.getByText(/let the time run/i)).toHaveCount(0)
  // It is practice: nothing is added to the record, and Next stays off for a pair that is not the mission pair.
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled()
  await expect.poll(() => savedPredictionCount(page)).toBeLessThanOrEqual(0)
})

test('a free pair prediction that is wrong says why, without blame', async ({ page }) => {
  await openBench(page)
  await buildPair(page, 'Zinc', 'Steel')
  await page.getByRole('radio', { name: 'Steel' }).check()
  await page.getByRole('button', { name: 'Lock in my prediction' }).click()
  const reveal = page.getByTestId('predict-reveal')
  await expect(reveal).toContainText('Your prediction was wrong this time.')
  await expect(reveal).toContainText("Zinc is the anode: it's more active than steel.")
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

test('the dive shows the closed circuit, and Escape closes it', async ({ page }) => {
  await openObserve(page)
  const drop = page.getByRole('button', { name: 'Look inside the drop' })
  await drop.click()
  const dive = page.getByRole('dialog', { name: 'Inside the drop' })
  await expect(dive.locator('.droplet-flow-status')).toHaveText('Flow playing.')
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
    await expect(page.getByTestId('result').getByRole('img', { name: /100 percent of the safety margin is used up/ })).toBeVisible()
  })

  test('one anode runs out early: the card says so, and the fix fails even though the steel lasted', async ({ page }) => {
    await openFix(page)
    await expect(page.getByText(/Anodes wear away as they work, so they must last all 20 years/)).toBeVisible()
    await chooseAnodes(page, 'Aluminium', 1)
    await fastForward(page).click()
    const result = page.getByTestId('result')
    await expect(result.getByRole('heading', { level: 1, name: /^The anodes ran out after \d+ years?$/ })).toBeFocused()
    await expect(result.getByText(/^The anodes were used up after \d+ years?\. After that, nothing protected the steel\.$/)).toBeVisible()
    await expect(result).toHaveAttribute('data-survives', 'false')
    await expect(page.getByRole('button', { name: 'Try a different fix' })).toBeVisible()
  })

  test('enough aluminium anodes within budget: the hull survives', async ({ page }) => {
    await openFix(page)
    await chooseAnodes(page, 'Aluminium', 2)
    await expect(page.getByText('Spent 80 of 100 credits')).toBeVisible()
    await expect(page.getByRole('meter', { name: 'Budget' })).toHaveAttribute('aria-valuetext', 'Spent 80 of 100 credits')
    // The coin is decoration: it sits beside the words and screen readers skip it.
    await expect(page.locator('.budget .coin')).toBeVisible()
    await expect(page.locator('.budget .coin')).toHaveAttribute('aria-hidden', 'true')
    await expect(page.getByText(/You have 100 credits to spend/)).toBeVisible()
    await expect(page.getByText('40 credits each').first()).toBeVisible()
    await expect(page.getByText(/Over budget/)).toHaveCount(0)
    await fastForward(page).click()
    await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
    await expect(page.getByText('Spent 80 of 100 credits')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByTestId('result')).toHaveCount(0)
  })

  test('over budget still runs, and the meter says over budget in words', async ({ page }) => {
    await openFix(page)
    await chooseAnodes(page, 'Zinc', 3)
    await expect(page.getByText('Spent 120 of 100 credits')).toBeVisible()
    await expect(page.getByText('Over budget by 20 credits')).toBeVisible()
    await fastForward(page).click()
    await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
    await expect(page.getByText('Over budget by 20 credits')).toBeVisible()
  })

  test('the fix offers anodes only: there is no paint option', async ({ page }) => {
    await openFix(page)
    await expect(page.getByRole('checkbox', { name: /^Paint the hull/ })).toHaveCount(0)
    await expect(page.getByRole('radio', { name: /^Zinc/ })).toBeVisible()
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

test('picking magnesium shows a one-line hint that it is mostly used in soil and fresh water', async ({ page }) => {
  await openFix(page)
  const hint = page.getByRole('status').filter({ hasText: /soil and fresh water/ })
  await expect(hint).toHaveCount(0)
  await page.getByRole('radio', { name: /^Magnesium/ }).check()
  await expect(hint).toBeVisible()
  await page.getByRole('radio', { name: /^Aluminium/ }).check()
  await expect(hint).toHaveCount(0)
})

// Firefox gives requestAnimationFrame the frame's start time, which can be earlier than the
// performance.now() read when the animation began. Imitate that here in every browser.
test('the fast-forward copes with a frame time earlier than its start (as Firefox gives)', async ({ page }) => {
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (cb) => raf((t) => cb(t - 40))
  })
  await openFix(page)
  await chooseAnodes(page, 'Aluminium', 2)
  await fastForward(page).click()
  await expect(page.getByRole('radio', { name: /^Zinc/ })).toBeDisabled()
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

const restoredHull = (page: Page) => page.getByRole('img', { name: /0 percent of the safety margin is used up/ })

test('success restores the boat, shows the career card and three stars; the town still counts only official labs', async ({ page }) => {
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

  await page.getByRole('link', { name: 'Back to Explore' }).click()
  // The town hub lists only the six official investigations: a legacy mission is history, not one of them (A05).
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('data-status', 'not-started')
  await expect(page.locator('main')).not.toContainText(/\bstars?\b/i)
})

test('Explore never shows mission stars, before or after the run', async ({ page }) => {
  await openFix(page)
  await chooseAnodes(page, 'Aluminium', 2)
  await fastForward(page).click()
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
  // The run survived, but the student has not reached the payoff yet.
  await expect.poll(() => savedStep(page)).toBe('outcome')
  expect(await savedStatus(page)).toBe('in-progress')
  await page.goto('#/explore')
  // The town hub lists only the six official investigations: a legacy mission is history, not one of them (A05).
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('data-status', 'not-started')
  await expect(page.locator('main')).not.toContainText(/\bstars?\b/i)
})

test('reopening a solved mission in the same session goes straight to the career card', async ({ page }) => {
  await openFix(page)
  await solveWithinBudget(page)
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expect.poll(() => savedStep(page)).toBe('payoff')
  await expect.poll(() => savedStatus(page)).toBe('solved')
  await page.getByRole('link', { name: 'Back to Explore' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  // The town no longer links legacy missions (A05); the mission route still reopens it.
  await page.goto('#/mission/shipyard')
  await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible({ timeout: 15_000 })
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
          if (!idb.objectStoreNames.contains(st!)) {
            idb.close()
            return resolve(null)
          }
          const all = idb.transaction(st!).objectStore(st!).getAll()
          all.onerror = () => {
            idb.close()
            resolve(null)
          }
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

test('reset experiment is offered on explain, fix and the result, and keeps the explanation record', async ({ page }) => {
  await openSecondQuestion(page)
  await expect(page.getByRole('button', { name: 'Reset experiment' })).toBeVisible()
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reset experiment' })).toBeVisible()
  await fastForward(page).click()
  await expect(page.getByTestId('result')).toBeVisible()
  await page.getByRole('button', { name: 'Reset experiment' }).click()
  await page.getByRole('button', { name: 'Yes, start again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Left slot: empty' })).toBeVisible()
  expect(await savedPredictionCount(page)).toBe(1)
})

test('a saved state that cannot be shown starts again at the brief, and says so', async ({ page }) => {
  await openRun(page)
  await expect.poll(() => savedStep(page)).toBe('run')
  // Damage the save: an experiment step with no pair on the bench.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onsuccess = () => {
          const store = open.result.transaction('progress', 'readwrite').objectStore('progress')
          const all = store.getAll()
          all.onsuccess = () => {
            const row = all.result[0]
            row.checkpoint.state.pair = null
            const put = store.put(row)
            put.onsuccess = () => {
              open.result.close()
              resolve()
            }
          }
        }
      }),
  )
  await page.reload()
  await expect(page.getByText("Your saved progress couldn't be read, so this mission starts again from the beginning.")).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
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
  await page.goto('#/explore')
  // The town hub lists only the six official investigations: a legacy mission is history, not one of them (A05).
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('data-status', 'not-started')
  await expect(page.locator('main')).not.toContainText(/\bstars?\b/i)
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

// ---- Saving fails: the student is told ----

test('a failed save warns that progress will not be kept', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  // From now on every write to the database throws, as in a full or blocked store.
  await page.evaluate(() => {
    const boom = () => {
      throw new DOMException('Quota', 'QuotaExceededError')
    }
    IDBObjectStore.prototype.put = boom
    IDBObjectStore.prototype.add = boom
  })
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText("This browser can't save your progress")
  // The mission still plays on.
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
})

// ---- The brief's first line is announced ----

test('the Next button points at the current line, so the first line is read out', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  const next = page.getByRole('button', { name: 'Next' })
  await expect(next).toBeFocused()
  const line = page.locator('.scene-line')
  const id = await line.getAttribute('id')
  expect(id).toBeTruthy()
  await expect(next).toHaveAttribute('aria-describedby', id!)
  await expect(line).toContainText(LINE_1)
})

// ---- The full journey ----

/** How a student gets through the mission: with a pointer, or with the keyboard alone. */
interface Actor {
  /** Press a button (or link). */
  press(target: Locator): Promise<void>
  /** Pick a radio button. */
  pick(target: Locator): Promise<void>
  /** Tick a checkbox. */
  tick(target: Locator): Promise<void>
  /** Put a metal in a slot. */
  place(metal: string, slot: RegExp): Promise<void>
  /** Turn the dial to about a year. */
  turnToAboutAYear(): Promise<void>
}

/** True when the focused element (or the label around it) has a visible focus ring. */
async function focusRingShows(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const ring = (el: Element) => {
      const cs = getComputedStyle(el)
      return (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none'
    }
    const el = document.activeElement
    if (!el || el === document.body) return false
    return ring(el) || (el.closest('label') ? ring(el.closest('label')!) : false)
  })
}

const isFocused = (l: Locator) => l.evaluate((el) => el === document.activeElement, undefined, { timeout: 2000 }).catch(() => false)

/** Presses Tab until the target has focus, and checks the focus ring is visible. No click, no focus() call. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeEnabled()
  for (let i = 0; i < 150 && !(await isFocused(target)); i++) await page.keyboard.press('Tab')
  await expect(target, 'every control can be reached with Tab').toBeFocused()
  expect(await focusRingShows(page), 'the focus ring is visible').toBe(true)
}

const pointer = (page: Page): Actor => ({
  press: (t) => t.click(),
  pick: (t) => t.check(),
  tick: (t) => t.check(),
  async place(metal, slot) {
    // The first placement is a real drag; it works the same as a tap.
    await drag(page, page.getByRole('button', { name: metal, exact: true }), page.getByRole('button', { name: slot }))
  },
  async turnToAboutAYear() {
    const box = (await dial(page).boundingBox())!
    const r = box.width * 0.3
    // 30 degrees right of straight up is 0.6 of the way round: about a year.
    await page.mouse.click(box.x + box.width / 2 + r * Math.sin(Math.PI / 6), box.y + box.height / 2 - r * Math.cos(Math.PI / 6))
  },
})

const keyboard = (page: Page): Actor => ({
  async press(t) {
    await tabTo(page, t)
    await page.keyboard.press('Enter')
  },
  async pick(t) {
    const group = page.locator(`input[type="radio"][name="${await t.getAttribute('name')}"]`)
    await expect(group.first()).toBeVisible()
    const inGroup = () => group.evaluateAll((els) => els.includes(document.activeElement as HTMLInputElement))
    for (let i = 0; i < 150 && !(await inGroup()); i++) await page.keyboard.press('Tab')
    expect(await inGroup(), 'the radio group can be reached with Tab').toBe(true)
    for (let i = 0; i < 8 && !(await isFocused(t)); i++) await page.keyboard.press('ArrowDown')
    await expect(t).toBeFocused()
    expect(await focusRingShows(page), 'the focus ring is visible').toBe(true)
    if (!(await t.isChecked())) await page.keyboard.press('Space')
    await expect(t).toBeChecked()
  },
  async tick(t) {
    await tabTo(page, t)
    await page.keyboard.press('Space')
    await expect(t).toBeChecked()
  },
  async place(metal, slot) {
    await this.press(page.getByRole('button', { name: metal, exact: true }))
    await this.press(page.getByRole('button', { name: slot }))
  },
  async turnToAboutAYear() {
    await tabTo(page, dial(page))
    for (let i = 0; i < 6; i++) await page.keyboard.press('PageUp')
  },
})

const sceneNext = (page: Page) => page.locator('.scene-next')

/** Plays the whole mission, brief to career card, asserting each step as it goes. */
async function playMission(page: Page, who: Actor, startFromTown = false) {
  const h1 = (name: string) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  const line = page.locator('[aria-live="polite"]')

  if (startFromTown) {
    // The town hub offers only the six official labs (A05); the legacy mission keeps its own route.
    await page.goto('#/explore')
    await h1('Explore the town')
    await expect(page.locator('main a[href^="#/mission/"]')).toHaveCount(0)
  }
  await page.goto('#/mission/shipyard')

  // Brief: three lines, then Done.
  await expect(line).toContainText(LINE_1)
  await who.press(sceneNext(page))
  await expect(line).toContainText(LINE_2)
  await who.press(sceneNext(page))
  await expect(line).toContainText(LINE_3)
  await who.press(page.getByRole('button', { name: 'Done' }))

  // Tutorial: place, clip, dial, start.
  await h1('Quick tour')
  await who.place('Steel', /^Left slot/)
  await who.press(page.getByRole('button', { name: 'Clip the wire to the left metal' }))
  await who.turnToAboutAYear()
  await who.press(page.getByRole('button', { name: 'Start the mission' }))

  // Bench: steel and copper, both clips, and the voltmeter reads.
  await h1('Lab bench')
  await who.press(page.getByRole('button', { name: 'Steel', exact: true }))
  await who.press(page.getByRole('button', { name: /^Left slot/ }))
  // A drag ends with a short guard against a stray tap on the tray, so it comes last before the clips.
  await who.place('Copper', /^Right slot/)
  await who.press(page.getByRole('button', { name: 'Clip the wire to the left metal' }))
  await who.press(page.getByRole('button', { name: 'Clip the wire to the right metal' }))
  await expectFeCuReading(page)
  await who.press(page.getByRole('button', { name: 'Next' }))

  // Predict: choosing an answer enables Next, which commits the prediction and advances.
  const predictNext = page.getByRole('button', { name: 'Next' })
  await expect(predictNext).toBeDisabled()
  await who.pick(page.getByRole('radio', { name: 'Steel' }))
  await expect(predictNext).toBeEnabled()
  await who.press(predictNext)

  // Run: turn time to about a year; the steel rusts.
  await expect(dial(page)).toBeVisible()
  await who.turnToAboutAYear()
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await expect(page.locator('.strip-rust')).toHaveCount(1)
  await who.press(page.getByRole('button', { name: 'See what happened' }))

  // Observe, and dive into the drop and back out.
  await h1('What happened')
  await expect(page.getByText('Your prediction was right.')).toBeVisible()
  await who.press(page.getByRole('button', { name: 'Look inside the drop' }))
  const dive = page.getByRole('dialog', { name: 'Inside the drop' })
  await expect(dive.getByText('Fe → Fe²⁺ + 2e⁻')).toBeVisible()
  await who.press(page.getByRole('button', { name: 'Back to the bench' }))
  await expect(dive).toHaveCount(0)
  await who.press(page.getByRole('button', { name: 'Explain it' }))

  // Explain: a wrong answer first, so the hint shows, then the right ones.
  await expect(page.locator('.notebook-stage').getByText('Why did the steel corrode and not the copper?')).toBeVisible()
  await who.pick(page.getByRole('radio', { name: 'Copper is a stronger metal' }))
  await who.press(page.getByRole('button', { name: 'Check' }))
  await expect(page.getByRole('status').filter({ hasText: 'Look at which metal the electrons left in the drop.' })).toBeVisible()
  await who.pick(page.getByRole('radio', { name: /^Steel is more active/ }))
  await who.press(page.getByRole('button', { name: 'Check' }))
  await who.pick(page.getByRole('radio', { name: /^Through the metal wire/ }))
  await who.press(page.getByRole('button', { name: 'Check' }))

  // Fix the boat: two aluminium anodes, within budget.
  await h1('Fix the boat')
  await who.pick(page.getByRole('radio', { name: /^Aluminium/ }))
  await who.press(page.getByRole('button', { name: 'Add an anode' }))
  await expect(page.getByTestId('anode-count')).toHaveText('2 anodes')
  await who.press(fastForward(page))
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
  await who.press(page.getByRole('button', { name: 'Next' }))

  // The boat is restored, then the success scene, then the career card.
  await h1('The boat is restored')
  await who.press(page.getByRole('button', { name: 'Next' }))
  await expect(line).toContainText("Twenty years and the hull's still sound.")
  await who.press(sceneNext(page))
  await expect(line).toContainText("The anodes gave themselves up so the steel didn't have to.")
  await who.press(sceneNext(page))
  await expect(line).toContainText('Here, take my card.')
  await who.press(page.getByRole('button', { name: 'Done' }))
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  // One wrong explanation on the way, so no star for explaining first time.
  // The payoff shows this run's stars; Explore keeps the best, so the heading says which.
  await expect(page.getByRole('heading', { level: 2, name: 'Stars this run' })).toBeVisible()
  await expect(page.getByText('2 of 3 stars: solved, within budget')).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('solved')
}

test('completes the whole shipyard mission and returns to the town hub', async ({ page }) => {
  test.setTimeout(60_000)
  await playMission(page, pointer(page), true)
  await page.getByRole('link', { name: 'Back to Explore' }).click()
  await expect(page.getByRole('region', { name: 'Welcome to Rust Coast' })).toHaveCount(0)
  // The town hub lists only the six official investigations: a legacy mission is history, not one of them (A05).
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('data-status', 'not-started')
  await expect(page.locator('main')).not.toContainText(/\bstars?\b/i)
})

test('full journey with a pointer: brief, tutorial, bench, predict, run, observe, dive, explain, fix, payoff', async ({ page }) => {
  test.setTimeout(40_000)
  await playMission(page, pointer(page))
})

test('full journey with the keyboard only: every step is reachable and shows focus', async ({ page }) => {
  test.setTimeout(40_000)
  await playMission(page, keyboard(page))
})

test.describe('full journey with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the whole mission plays, with the sky still and the fades short', async ({ page }) => {
    test.setTimeout(40_000)
    await playMission(page, pointer(page))
  })
})

test('offline: the mission plays after going offline', async ({ page, context }) => {
  test.setTimeout(40_000)
  // First visit online, until the service worker owns the page.
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)
  await context.setOffline(true)
  const fresh = await context.newPage()
  await playMission(fresh, pointer(fresh))
})

test('reload in the middle of the dive resumes at observe with the dial kept', async ({ page }) => {
  await openRun(page)
  await turnDial(page, 'PageUp', 6)
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await page.getByRole('button', { name: 'See what happened' }).click()
  await page.getByRole('button', { name: 'Look inside the drop' }).click()
  await expect(page.getByRole('dialog', { name: 'Inside the drop' })).toBeVisible()
  // A dive is saved as the observe step it came from, with the dial where the student left it.
  await expect.poll(() => savedDialYears(page)).toBeGreaterThan(0.5)
  await expect.poll(() => savedStep(page)).toBe('observe')
  const years = await savedDialYears(page)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Look inside the drop' })).toBeVisible()
  expect(await savedDialYears(page)).toBe(years)
  await expect(page.getByText(/^steel strip: \d+ percent of the safety margin is used up/)).toBeAttached()
  await expect(page.locator('.strip-rust')).toHaveCount(1)
})

// ---- Accessibility: axe on every step ----

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

/** Runs axe (WCAG 2.0 and 2.1, A and AA) on the page as it is, and fails with a readable list. */
async function expectNoViolations(page: Page, step: string) {
  // Colour contrast is measured on what is painted, so let the short fades finish first (looping animations are left alone).
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).length,
      ),
    )
    .toBe(0)
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `axe violations at: ${step}`).toEqual([])
}

test('no axe violations (WCAG 2.1 AA) on every step', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  const check = (step: string) => expectNoViolations(page, step)
  const line = page.locator('[aria-live="polite"]')

  // Brief and tutorial.
  await page.goto('#/mission/shipyard')
  await expect(line).toContainText(LINE_1)
  await check('brief, first line')
  await sceneNext(page).click()
  await expect(line).toContainText(LINE_2)
  await check('brief, second line')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
  await check('tutorial, place')
  await page.getByRole('button', { name: 'Steel', exact: true }).click()
  await page.getByRole('button', { name: /^Left slot/ }).click()
  await check('tutorial, clip')
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await expect(dial(page)).toBeVisible()
  await check('tutorial, dial')
  await page.getByRole('button', { name: 'Skip tutorial' }).click()

  // Bench, predict, run.
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
  await check('bench, empty')
  await buildPair(page, 'Steel', 'Copper')
  await expectFeCuReading(page)
  await check('bench, built')
  await page.getByRole('button', { name: 'Next' }).click()
  await check('predict')
  await page.getByRole('radio', { name: 'Steel' }).check()
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled()
  await check('predict, answer selected')
  await page.getByRole('button', { name: 'Next' }).click()
  await check('run, morning')
  // Night sky: the dial at a night phase (0.02 of the dial is 0.8 of a day).
  await turnDial(page, 'ArrowRight', 2)
  await expect(page.locator('.sky')).toHaveAttribute('data-phase', 'night')
  await check('run, night sky')
  await page.screenshot({ path: 'test-results/night-sky-bench.png', fullPage: true })
  await turnDial(page, 'PageUp', 6)
  await check('run, a year, steel rusting')
  await page.getByRole('button', { name: 'See what happened' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'What happened' })).toBeVisible()
  await check('observe')

  // The reset question, then back.
  await page.getByRole('button', { name: 'Reset experiment' }).click()
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeVisible()
  await check('reset question')
  await page.getByRole('button', { name: 'Keep going' }).click()

  // The dive.
  await page.getByRole('button', { name: 'Look inside the drop' }).click()
  await expect(page.getByRole('dialog', { name: 'Inside the drop' })).toBeVisible()
  await expect(page.getByTestId('dive')).toBeVisible()
  await check('dive open')
  await page.getByRole('button', { name: 'Back to the bench' }).click()

  // Explain, with a wrong answer and its hint.
  await page.getByRole('button', { name: 'Explain it' }).click()
  await check('explain')
  await page.getByRole('radio', { name: 'Copper is a stronger metal' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Look at which metal the electrons left in the drop.' })).toBeVisible()
  await check('explain, wrong answer hint')
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()

  // Fix: nothing, over budget, then the failure card.
  await expect(page.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
  await check('fix, nothing chosen')
  await chooseAnodes(page, 'Zinc', 3)
  await expect(page.getByText('Over budget by 20')).toBeVisible()
  await check('fix, over budget')
  await page.getByRole('radio', { name: /^No anodes/ }).check()
  await fastForward(page).click()
  await expect(failedYears(page)).toBeVisible()
  await check('failure card')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(line).toContainText("That hull didn't make it.")
  await check('failure scene')
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lab bench' })).toBeVisible()
  await check('bench, after failure')
})

test('no axe violations on the success card, the restored boat and the career card', async ({ page }) => {
  test.setTimeout(40_000)
  await openFix(page)
  await chooseAnodes(page, 'Aluminium', 2)
  await fastForward(page).click()
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible()
  await expectNoViolations(page, 'success result card')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The boat is restored' })).toBeVisible()
  await expect.poll(() => page.locator('svg.boat').getAttribute('data-level')).toBe('0.00')
  await expectNoViolations(page, 'boat restored')
  await page.getByRole('button', { name: 'Next' }).click()
  await expectNoViolations(page, 'success scene')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await expectNoViolations(page, 'payoff, career card')
})
