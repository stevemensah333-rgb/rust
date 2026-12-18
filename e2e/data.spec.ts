import { readFileSync } from 'node:fs'
import { expect, test } from './helpers.ts'

test('backs up and restores through the Your data screen', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Back up my data' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^rust-coast-backup-\d{4}-\d{2}-\d{2}\.rustcoast$/)

  // Change the explore nickname in the file, so we can see the restore stick.
  const backup = JSON.parse(readFileSync(await download.path(), 'utf8'))
  backup.data.profiles[0].nickname = 'Restored Ama'
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  // Screen-reader users must land on the question, not be left on the file input.
  await expect(page.getByText('This replaces all progress on this device with the backup. Continue?')).toBeFocused()
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByRole('status')).toHaveText('Your data is restored.')
  // The confirm button is gone, so focus must land on the result, not fall back to the page.
  await expect(page.getByRole('status')).toBeFocused()

  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const nickname = await page.evaluate(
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
  expect(nickname).toBe('Restored Ama')

  // Cancelling returns focus to the file picker.
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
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
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(page.getByRole('link', { name: 'Your data' })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  }
  await page.getByRole('link', { name: 'Your data' }).click()
  await expect(page.getByText('Your browser may clear saved data if the device runs low on space')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
