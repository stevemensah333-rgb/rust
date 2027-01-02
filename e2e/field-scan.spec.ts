import { readFileSync } from 'node:fs'
// Field Scan (V3.1 A15): the manual-first field note flow. A saved note can
// complete an optional field task; it never changes the six investigations.
// The photo stays on screen only: nothing about it is stored.
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'

// A 1×1 PNG, generated here: no asset file involved.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('a field task opens Field Scan; a described note completes it without touching the six', async ({ page }) => {
  await page.goto('/#/tasks')
  const row = page.locator('.task-row').filter({ hasText: 'Spot visible corrosion' })
  await row.getByRole('link', { name: /Open Field Scan/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await expect(page.locator('nav').getByRole('link', { name: 'Field Scan' }).first()).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('[data-task="field:visible-corrosion"] input')).toBeChecked()
  await expect(page.locator('.fs-safety')).toContainText('Do not touch rusty, sharp or unstable things')

  // Words are required, and so is at least one thing the learner saw.
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByRole('alert')).toHaveText('Write a short description first.')
  await page.getByLabel('Describe it in your own words').fill('Orange flakes at the bottom of the bike rack.')
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByRole('alert')).toHaveText('Tick at least one thing you saw.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()

  await expect(page.getByText('Saved. It counts for “Spot visible corrosion”. It never changes your investigation count.')).toBeFocused()
  await expect(page.getByRole('link', { name: 'Corrosion Exposure' })).toHaveAttribute('href', /#\/experiment\/corrosion-exposure.*from=field-scan/)
  const notes = page.locator('.fs-note-row')
  await expect(notes).toHaveCount(1)
  await expect(notes.first()).toContainText('Your description')
  await expect(notes.first()).toContainText('Orange flakes at the bottom of the bike rack.')

  await page.goto('/#/tasks')
  const done = page.locator('.task-row').filter({ hasText: 'Spot visible corrosion' })
  await expect(done).toContainText('Your description')
  await expect(done.getByRole('link', { name: /Add another note/ })).toBeVisible()
  await expect(page.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()

  // A lab opened from Field Scan comes back to Field Scan.
  await page.goto('/#/experiment/corrosion-exposure?from=field-scan')
  await page.getByRole('link', { name: 'Back to Field Scan' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await expect(page.locator('.fs-note-row')).toHaveCount(1)
})

test('a curated example is saved and shown as a curated example, never as field work', async ({ page }) => {
  await page.goto('/#/field-scan?task=field%3Acoated-vs-uncoated')
  await page.getByLabel('I cannot go out: use a curated example').check()
  await expect(page.locator('.fs-curated')).toContainText('Curated example')
  await expect(page.getByLabel('Describe it in your own words')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It counts for “Compare coated and uncoated”/)).toBeVisible()
  await expect(page.locator('.fs-note-row[data-provenance="curated-example"]')).toContainText('Curated example')
  await page.goto('/#/tasks')
  await expect(page.locator('.task-row').filter({ hasText: 'Compare coated and uncoated' })).toContainText('Curated example')
})

test('a photo stays on screen only; nothing about it is stored, and a note can be deleted', async ({ page }) => {
  await page.goto('/#/field-scan')
  await page.getByLabel('I will add a photo too').check()
  await expect(page.getByText(/not saved, shared or sent anywhere/)).toBeVisible()
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'rail.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByAltText('Your photo, shown here only')).toBeVisible()
  await page.getByRole('button', { name: 'Look closer' }).click()
  await expect(page.getByRole('button', { name: 'Fit the photo' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('I can see a coating that protects the metal (paint, plastic, zinc or another layer)').check()
  await page.getByLabel('Describe it in your own words').fill('A grey railing with a smooth coat.')
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText('Saved to your notebook.')).toBeVisible()
  await expect(page.locator('.fs-note-row[data-provenance="field-photo"]')).toContainText('Your observation, with a photo')

  // Stored: the words and tags only — no photo, no model result, no image data.
  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const req = open.result.transaction('meta').objectStore('meta').getAll()
          req.onsuccess = () => resolve(JSON.stringify(req.result.filter((r: { key: string }) => r.key.startsWith('fieldObservation:'))))
        }
      }),
  )
  expect(stored).toContain('"photo":null')
  expect(stored).toContain('"classification":null')
  expect(stored).not.toMatch(/data:image|blob:/)

  // Delete asks first; Escape keeps it; "Delete it" removes it.
  await page.getByRole('button', { name: 'Delete field note 1' }).click()
  await expect(page.getByText('Delete this field note? This cannot be undone.')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('.fs-note-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'Delete field note 1' }).click()
  await page.getByRole('button', { name: 'Delete it' }).click()
  await expect(page.locator('.fs-note-row')).toHaveCount(0)
  await expect(page.getByText('No field notes yet.')).toBeVisible()
})

test('no axe violations on Field Scan at desktop and phone sizes', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/#/field-scan?task=field%3Aprotective-coating')
    await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
    await page.getByLabel('I will add a photo too').check()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 10_000 })
      .toBe(true)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`),
      `accessibility violations at ${viewport.width}px`,
    ).toEqual([])
  }
})

test('A16: Ama in Field Scan puts safety first and never judges the object', async ({ page }) => {
  await page.goto('/#/field-scan')
  await page.getByRole('button', { name: 'Ask Ama' }).click()
  const panel = page.getByRole('complementary', { name: 'Ama’s help' })
  await expect(panel).toHaveAttribute('data-rule', 'field-scan:1')
  await expect(panel).toContainText('Stay safe')
  await panel.getByRole('button', { name: 'Another hint' }).click()
  await panel.getByRole('button', { name: 'Another hint' }).click()
  await expect(panel).toContainText('A photo cannot show how corrosion started')
  await panel.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Ask Ama' })).toBeFocused()
})

test('C08: field notes appear in the notebook and survive a backup round trip without extra evidence', async ({ page, browser }) => {
  await page.goto('/#/field-scan?task=field%3Avisible-corrosion')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByLabel('Describe it in your own words').fill('TEST NOTE: rust on the bike rack.')
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It counts for “Spot visible corrosion”/)).toBeVisible()

  // The notebook lists the note with its provenance and the related lab; the six are untouched.
  await page.goto('/#/student')
  const section = page.getByTestId('notebook-field-notes')
  await expect(section.getByRole('heading', { name: 'Your field notes' })).toBeVisible()
  await expect(section).toContainText('Spot visible corrosion')
  await expect(section).toContainText('Your description')
  await expect(section).toContainText('“TEST NOTE: rust on the bike rack.”')
  await expect(section).toContainText('You saw: I can see rust or other corrosion')
  await expect(section.getByRole('link', { name: /Test the idea in the lab: Corrosion Exposure/ })).toHaveAttribute('href', /#\/experiment\/corrosion-exposure/)
  await expect(page.locator('.shell-progress')).toContainText('0 of 6')

  // Save progress, then restore into a fresh browser twice.
  await page.goto('/#/data')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up my data' }).click()])
  const text = readFileSync(await download.path(), 'utf8')
  const file = JSON.parse(text)
  expect(file.schemaVersion).toBe(13)
  expect(file.data.fieldObservations).toHaveLength(1)
  expect(text).not.toMatch(/data:image|blob:/)

  const fresh = await (await browser.newContext()).newPage()
  await fresh.goto(page.url().replace(/#.*$/, '#/data'))
  await expect(fresh.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  for (let i = 0; i < 2; i++) {
    await fresh.getByLabel('Restore from a file').setInputFiles({ name: 'b.rustcoast', mimeType: 'application/json', buffer: Buffer.from(text) })
    await expect(fresh.getByText('Field notes: 1 note (words only, no photos). It replaces the field notes on this device.')).toBeVisible()
    await fresh.getByRole('button', { name: 'Replace my data' }).click()
    await expect(fresh.getByRole('status')).toHaveText('Your data is restored.')
  }
  await fresh.goto(fresh.url().replace(/#.*$/, '#/field-scan'))
  await expect(fresh.locator('.fs-note-row')).toHaveCount(1)
  await fresh.goto(fresh.url().replace(/#.*$/, '#/tasks'))
  const row = fresh.locator('.task-row').filter({ hasText: 'Spot visible corrosion' })
  await expect(row).toContainText('Done')
  await expect(row).toContainText('Evidence: Your description')
  await expect(fresh.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
})

test('the rust checker is off unless its preview is turned on: no download, no result, manual notes work', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto('/#/field-scan')
  await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await page.getByLabel('I will add a photo too').check()
  await page.locator('.fs-photo input[type=file]').setInputFiles({ name: 'scene.jpg', mimeType: 'image/jpeg', buffer: readFileSync('e2e/fixtures/fieldscan/scene-480x360.jpg') })
  await expect(page.locator('.fs-photo-frame img')).toBeVisible()
  // Off by default: only the switch, with no checker block, download, check button or result text.
  await expect(page.getByLabel('Use the rust checker on this device (preview)')).not.toBeChecked()
  await expect(page.locator('[data-rust-checker]')).toHaveCount(0)
  await expect(page.getByText('Check this photo')).toHaveCount(0)
  await expect(page.getByText(/Possible corrosion|No obvious corrosion|Download the rust checker/)).toHaveCount(0)
  await page.getByLabel('Describe it in your own words').fill('Brown patches on a gate hinge.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.locator('.fs-note-row')).toHaveCount(1)
  const stored = await page.evaluate(async () => {
    const req = indexedDB.open('rust-coast')
    const db: IDBDatabase = await new Promise((res, rej) => ((req.onsuccess = () => res(req.result)), (req.onerror = () => rej(req.error))))
    const rows: { key: string; value: unknown }[] = await new Promise((res) => {
      const all = db.transaction('meta').objectStore('meta').getAll()
      all.onsuccess = () => res(all.result)
    })
    db.close()
    return JSON.stringify(rows.filter((r) => r.key.startsWith('fieldObservation:')))
  })
  expect(stored).toContain('"photo":null')
  expect(stored).toContain('"classification":null')
  expect(stored).not.toMatch(/corrosion_score|score|data:image|blob:/)
  expect(requests.filter((u) => /\/fieldscan\/|fieldscan-pack|\.onnx|\.wasm|onnxruntime|manifest\.json$/.test(u) && !u.endsWith('manifest.webmanifest'))).toEqual([])
})
