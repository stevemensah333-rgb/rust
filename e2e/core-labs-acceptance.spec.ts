// C06 acceptance for the labs as games, on a real build: a first-time
// learner starts with one main action and nothing revealed; reduced motion
// leaves nothing animating; and real lab evidence with a started game
// survives a .rustcoast backup into a fresh browser, resumes, and shows in
// Tasks and on the town map. The completion rules themselves are unit-tested
// in src/sim/completion.test.ts and src/sim/exp1CompletionAudit.test.ts.
import { readFileSync } from 'node:fs'
import { expect, test } from './helpers.ts'
import { plantPart, savedRow } from './labRun.ts'

const LABS = [
  ['corrosion-exposure', 'Experiment 1: Corrosion Exposure'],
  ['mr-copper-miss-sulfate', /Experiment 2/],
  ['fruit-juice-objective', 'Experiment 3: Fruit Juice Objective'],
  ['poly-coat', 'Experiment 4: Poly Coat'],
  ['quick-silver', 'Experiment 5: Quick Silver'],
  ['silver-pennies', 'Experiment 6: Silver Pennies'],
] as const

for (const [id, heading] of LABS) {
  test(`first start of ${id}: opens as a game, nothing revealed, nothing left moving with reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(`#/experiment/${id}`)
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
    await expect(page.locator('.voyage-stage')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 })
    // One lab, one way in: no other version, no evidence, no teacher wording.
    await expect(page.getByRole('button', { name: /Simple version/ })).toHaveCount(0)
    const text = await page.getByRole('main').innerText()
    expect(text).not.toMatch(/guide|simple version/i)
    expect(text).not.toMatch(/activity order|fell apart|disintegrat|\d+\.\d+ volts/i)
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0)
  })
}

test('backup round trip: a real lab attempt restores in a fresh browser, resumes, and shows in Tasks and the town', async ({ browser, baseURL }) => {
  // Device A: one Exp4 trial and a started market game, then a backup from Your data.
  const a = await browser.newContext({ baseURL })
  const pageA = await a.newPage()
  await pageA.goto('#/experiment/poly-coat')
  await plantPart(pageA, 'poly-coat-started')
  await pageA.getByRole('button', { name: 'Help the sellers' }).click()
  await expect(pageA.getByRole('button', { name: 'Set up the bench' })).toBeVisible()
  await expect.poll(() => savedRow(pageA, 'market:explore')).toBeTruthy()
  await pageA.goto('#/data')
  await expect(pageA.getByRole('button', { name: 'Back up my data' })).toBeEnabled()
  const [download] = await Promise.all([pageA.waitForEvent('download'), pageA.getByRole('button', { name: 'Back up my data' }).click()])
  const backupText = readFileSync(await download.path(), 'utf8')
  const backup = JSON.parse(backupText)
  expect(backup.schemaVersion).toBe(13)
  expect(backup.data.fieldObservations).toEqual([])
  expect(backup.data.experimentSessions.map((s: { experimentId: string }) => s.experimentId)).toEqual(['poly-coat'])
  await a.close()

  // Device B: fresh browser, restore, then the same attempt is there.
  const b = await browser.newContext({ baseURL })
  const pageB = await b.newPage()
  await pageB.goto('#/data')
  await pageB.getByLabel('Restore from a file').setInputFiles({ name: 'backup.rustcoast', mimeType: 'application/json', buffer: Buffer.from(backupText) })
  await pageB.getByRole('button', { name: 'Replace my data' }).click()
  await expect(pageB.getByRole('status')).toContainText('Your data is restored.')

  await pageB.goto('#/tasks')
  const row = pageB.locator('.task-row--official').filter({ hasText: 'Poly Coat' })
  await expect(row).toHaveAttribute('data-status', 'in-progress', { timeout: 15_000 })
  await expect(pageB.getByRole('main').getByText('0 of 6 investigations complete')).toBeVisible()
  await row.locator('a.task-go').click()
  await expect(pageB.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
  // The game resumes at the step it was left at.
  await expect(pageB.getByRole('button', { name: 'Set up the bench' })).toBeVisible()

  await pageB.goto('#/explore')
  await expect(pageB.locator('main .th-pin[data-location="market"]')).toHaveAttribute('data-status', 'in-progress')
  await b.close()
})
