import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help}`), `accessibility violations on ${name}`).toEqual([])
}

test('backs up and restores through the Your data screen', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Back up my data' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^rust-coast-backup-\d{4}-\d{2}-\d{2}\.rustcoast$/)

  const exploreNickname = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve, reject) => {
          const open = indexedDB.open('rust-coast')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const get = open.result.transaction('profiles').objectStore('profiles').get('explore')
            get.onsuccess = () => resolve(get.result.nickname)
            get.onerror = () => reject(get.error)
          }
        }),
    )

  const backupText = readFileSync(await download.path(), 'utf8')
  const backup = JSON.parse(backupText)
  const originalNickname = backup.data.profiles[0].nickname as string

  // A v3 backup edited after export fails its checksum: nothing is restored
  // and the current data is untouched.
  const tampered = JSON.parse(backupText)
  tampered.data.profiles[0].nickname = 'Restored Ama'
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(tampered)),
  })
  await expect(page.getByRole('status')).toContainText('has changed since it was saved')
  expect(await exploreNickname()).toBe(originalNickname)

  // The pristine file restores: the confirmation question takes focus, and
  // the result takes it back when the question closes.
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  })
  await expect(page.getByText('This replaces all progress on this device with the backup. Continue?')).toBeFocused()
  // The confirmation previews safe metadata before anything is replaced.
  await expect(page.getByText(/Profiles: Explorer/)).toBeVisible()
  await expect(page.getByText(/Backup saved:/)).toBeVisible()
  await expect(page.getByText(/Compatible with this version of Rust Coast/)).toBeVisible()
  // v4 backups carry lab work and say it replaces this device's lab work.
  await expect(page.getByText(/^Lab work: \d+ saved experiments?\./)).toBeVisible()
  // v6 backups carry field notes (words only) and say they replace this device's.
  await expect(page.getByText(/^Field notes: \d+ notes? \(words only, no photos\)\./)).toBeVisible()
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByRole('status')).toHaveText('Your data is restored.')
  await expect(page.getByRole('status')).toBeFocused()

  // Legacy (v2-shaped) files carry no checksum, so an edited legacy backup
  // still restores — the pre-v3 contract old files rely on.
  const legacy = JSON.parse(backupText)
  legacy.schemaVersion = 2
  delete legacy.checksum
  delete legacy.settings
  // Lab sessions arrived in v4; a real v2 file never has them (and a
  // pre-v4 file that does is rejected as malformed).
  delete legacy.data.experimentSessions
  // Field notes arrived in v6 (C08); an older file carrying them is rejected.
  delete legacy.data.fieldObservations
  // Application decisions arrived in v7; an older file carrying them is rejected.
  delete legacy.data.townChallenges
  delete legacy.data.voyages
  delete legacy.data.foundries
  delete legacy.data.bays
  delete legacy.data.markets
  delete legacy.data.studios
  delete legacy.data.platings
  // A v2 file has the retired mission progress table and mission-era class
  // assignments; both migrate away on import (backup v5).
  legacy.data.progress = []
  for (const row of legacy.data.classes) {
    delete row.experimentIds
    row.missionIds = ['shipyard']
  }
  for (const table of ['profiles', 'progress', 'classes', 'results'] as const) {
    for (const row of legacy.data[table]) row.schemaVersion = 2
  }
  legacy.data.profiles[0].nickname = 'Restored Ama'
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByRole('status')).toHaveText('Your data is restored.')

  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  expect(await exploreNickname()).toBe('Restored Ama')

  // Cancelling returns focus to the file picker.
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByLabel('Restore from a file')).toBeFocused()

  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'nope.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"nope":1}'),
  })
  await expect(page.getByRole('status')).toContainText("isn't a Rust Coast backup")
})

test("when the browser won't keep storage, nothing alarms and backup stays easy to find", async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  // Record a "denied" answer the way the app does after the first meaningful save.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('meta', 'readwrite')
          tx.objectStore('meta').put({
            key: 'persistence',
            value: { status: 'denied', trigger: 'classes', askedAt: 1, answeredAt: 2 },
            schemaVersion: 1,
          })
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      }),
  )
  // Your data is one step away on every screen: the top bar's menu.
  for (const hash of ['#/explore', '#/student', '#/teacher']) {
    await page.goto('/' + hash)
    // The top bar's link comes first (the notebook may also link to Your data in its text).
    await expect(page.getByRole('link', { name: 'Your data' }).first()).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
  await page.getByRole('link', { name: 'Your data' }).first().click()
  await expect(page.getByText('Your browser may clear saved data if the device runs low on space')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('clearing local data asks first; cancel keeps everything, confirm wipes', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  await expect(page.getByText(/Progress autosaves on this device/)).toBeVisible()

  await page.getByRole('button', { name: 'Clear local data' }).click()
  await expect(page.getByText(/This deletes all profiles/)).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: 'Clear local data' })).toBeFocused()
  await expect(page.locator('.coast-stat').filter({ hasText: 'Student profiles' })).toContainText('1')

  await page.getByRole('button', { name: 'Clear local data' }).click()
  await page.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByRole('status')).toHaveText('Local data cleared. A fresh explorer profile has been created.')
  await expect(page.getByRole('status')).toBeFocused()
  await expect(page.locator('.coast-stat').filter({ hasText: 'Student profiles' })).toContainText('1')
  await expect(page.locator('.coast-stat').filter({ hasText: 'Lab attempts' })).toContainText('0')
})

test('restore refuses an oversized file before reading it, and changes nothing', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible()
  // One byte past the backup reader's cap (MAX_BACKUP_CHARS = 10,000,000):
  // the handler must reject on file size alone, without a confirmation.
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'huge.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.alloc(10_000_001, 0x61),
  })
  await expect(page.getByRole('status')).toContainText('too large to be a Rust Coast backup')
  await expect(page.getByRole('button', { name: 'Replace my data' })).toBeHidden()
  await expect(page.locator('.coast-stat').filter({ hasText: 'Student profiles' })).toContainText('1')
})

test('A17: Your data explains each file, shows this device and keeps the display setting', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.getByRole('heading', { name: 'Which file is which?' })).toBeVisible()
  for (const name of ['Progress backup (.rustcoast)', 'Class pack (.rustcoast)', 'Results file (.rustcoast)', 'Portable app (rust-coast.html)']) {
    await expect(page.getByRole('term').filter({ hasText: name })).toBeVisible()
  }
  await expect(page.locator('.coast-stat').filter({ hasText: 'Field notes' })).toContainText('0')
  await expect(page.locator('[data-offline-state]')).not.toBeEmpty()
  await expect(page.locator('[data-model-state="unavailable"]')).toContainText('Not available in this version')
  // No install button for a model that does not exist.
  await expect(page.getByRole('button', { name: /install|download/i })).toHaveCount(0)
  const quality = page.getByRole('group', { name: 'Display quality' })
  await quality.getByLabel('2D (flat)').check()
  await page.reload()
  await expect(page.getByRole('group', { name: 'Display quality' }).getByLabel('2D (flat)')).toBeChecked()
  await expectNoAxeViolations(page, 'Your data')
})
