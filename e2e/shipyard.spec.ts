import { expect, test, type Page } from '@playwright/test'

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
