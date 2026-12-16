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
  await expect(page.getByRole('heading', { level: 1, name: 'tutorial' })).toBeVisible()
})

test('Escape skips the brief', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { level: 1, name: 'tutorial' })).toBeVisible()
})

test('the shipyard mission keeps its step after a reload', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.locator('[aria-live="polite"]')).toContainText(LINE_1)
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'tutorial' })).toBeVisible()
  await expect.poll(() => savedStatus(page)).toBe('in-progress')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'tutorial' })).toBeVisible()
})

test('an unknown mission offers a way back', async ({ page }) => {
  await page.goto('#/mission/nope')
  await expect(page.getByText("We couldn't find that mission.")).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toBeVisible()
})

// ---- The lab bench (setup step) ----

/** Skips the brief and the tutorial placeholder to land on the lab bench. */
async function openBench(page: Page) {
  await page.goto('#/mission/shipyard')
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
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
