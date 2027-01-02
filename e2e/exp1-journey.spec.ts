// Experiment 1 as the voyage game: a full play-through on a real build, with
// the completion rules' notes at every look, the rewards, and the saved lab.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, settleAnimations } from './helpers.ts'
import { completeExp1, plant, savedRow } from './labRun.ts'

type Page = import('@playwright/test').Page

/** How many of the four cups have a stored note at the 5-minute look. */
async function savedFiveMinuteNotes(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const info = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast') && !d.name.includes('fieldscan'))
    if (!info?.name) return 0
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(info.name!)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    const rows = await new Promise<{ key: string; value: { current?: { notes?: Record<string, (string | null)[]> } } }[]>((ok) => {
      const r = db.transaction('meta').objectStore('meta').getAll()
      r.onsuccess = () => ok(r.result)
      r.onerror = () => ok([])
    })
    db.close()
    const row = rows.find((x) => String(x.key).startsWith('voyage:'))
    return (row?.value.current?.notes?.['five-minutes'] ?? []).filter((n) => n !== null).length
  })
}

async function expectAccessible(page: Page, where: string) {
  await settleAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), where).toEqual([])
}

test('Exp1 voyage: play to harbour with the rewards, and the lab completes once', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/corrosion-exposure')
  const tap = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  await expect(page.locator('.voyage-stage[data-status="loading"]')).toHaveCount(0)
  for (const c of ['anode', 'cathode', 'metallic path', 'electrolyte']) await tap(`Meet the ${c}`)
  await expectAccessible(page, 'crew')
  await tap('Go to the test bench')
  for (const n of [1, 2, 3, 4]) await tap(new RegExp(`^Cup ${n} .*pour it in`))
  await tap('All filled. Make a prediction')
  await tap(/^Cup 4 .*will change the most/)
  await tap('Start the clock')
  // Students never see talk of a teacher guide, on any step.
  const noGuide = async (where: string) => expect(await page.getByRole('main').innerText(), where).not.toMatch(/guide/i)
  await noGuide('initial look')
  // No outcome is described at the looks the guide does not cover.
  await expect(page.locator('.voyage-stage')).not.toContainText(/rust|reaction|murkiness/i)
  await tap('No change I can see')
  await tap('Same for the other cups')
  await tap('Move the clock to 5-minute look')
  await tap('I could not tell')
  await tap('Same for the other cups')
  // Unfinished voyages survive a reload. The game saves just after each
  // change, so wait for the 5-minute notes to be stored before reloading.
  await expect(page.getByRole('button', { name: 'Move the clock to 15–20-minute look', exact: true })).toBeVisible()
  await expect.poll(() => savedFiveMinuteNotes(page)).toBe(4)
  await page.reload()
  const log = page.getByRole('textbox', { name: /^Ship’s log Write what you see/ })
  await expect(log).toHaveValue('')
  await tap('Move the clock to 15–20-minute look')
  // The learner's own note comes first: no example words, and no question yet.
  await expect(page.getByText('Look closely at cup 1, water. What do you notice?')).toBeVisible()
  await expect(page.locator('.voyage-stage')).not.toContainText(/rust|reaction|murkiness/i)
  await expect(page.getByRole('button', { name: /changed the most/ })).toHaveCount(0)
  await noGuide('15–20-minute note')
  for (let i = 0; i < 4; i++) await tap('Something changed')
  await tap(/^Cup 1 .*changed the most/)
  await expect(page.locator('.voyage-reply')).toContainText('Which wool is falling apart?')
  await expect(page.locator('.voyage-hull')).toContainText('75%')
  await expectAccessible(page, 'reaction')
  await tap(/^Cup 4 .*changed the most/)
  await expect(page.locator('.is-points dd')).toHaveText('100')
  await noGuide('reaction')
  await tap('Wait until 24 hours')
  // The Captain needs the learner's own words, not only the taps.
  await tap('Report to the Captain')
  await expect(page.locator('.voyage-reply')).toContainText('The Captain wants your own words')
  await expect(log).toBeFocused()
  await log.fill('TEST: cups 1 and 2 went brown, cup 4 fell apart')
  await expectAccessible(page, 'log')
  await tap('Report to the Captain')
  const answers = [
    /^Anode, Cathode, Metallic pathway, Electrolyte/, /^Both on the wool/, /salt-water wool turned murky/, /^Water and salt water show visible rust/,
    /^Dissolved salt adds ions/, /^Bubbles alone do not prove/, /^Keep it as dry as practical/, /^Conditions affected visible change/,
  ]
  for (const a of answers) {
    await noGuide('question')
    await tap(a)
    await noGuide('answer')
    await tap('Next')
  }
  await tap(/^Salt water with plenty of oxygen/)
  await tap('Next')
  await expect(page.getByRole('heading', { name: 'Why protect the hull?' })).toBeVisible()
  await expect(page.locator('.voyage-verdict')).toContainText('Rusting')
  // Every protection is watched before one is chosen.
  await tap(/^Barrier paint/)
  await expect(page.locator('.voyage-verdict')).toContainText('Protected')
  await tap(/^Impressed current/)
  await expect(page.getByRole('button', { name: /and sail$/ })).toHaveCount(0)
  await tap(/^Zinc anodes/)
  await noGuide('protect')
  await expectAccessible(page, 'protect')
  await tap('Use zinc anodes and sail')
  await expect(page.getByRole('heading', { name: 'Safe in harbour' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Your best: 500 points, 3 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 1 complete.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Career card: Corrosion engineer' })).toContainText('What they studied')
  await expectAccessible(page, 'harbour')

  // The log is in the saved lab record, which the notebook and teacher results read.
  const saved = await page.evaluate(async () => {
    const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open(name!)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    const rows = await Promise.all([...db.objectStoreNames].map((n) => new Promise<unknown[]>((ok) => {
      const r = db.transaction(n).objectStore(n).getAll()
      r.onsuccess = () => ok(r.result)
    })))
    db.close()
    return JSON.stringify(rows)
  })
  expect(saved).toContain('"reflection":"Ship’s log. 24 h: TEST: cups 1 and 2 went brown, cup 4 fell apart"')
  await page.getByRole('link', { name: 'Back to town' }).click()
  await expect(page.getByRole('main').getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp1 voyage: the chosen protection stays in the town when the voyage is played again', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('#/experiment/corrosion-exposure')
  await completeExp1(page, 'Barrier paint')
  await page.getByRole('button', { name: 'Sail again' }).click()
  await expect(page.getByRole('heading', { name: 'Meet the ACME crew' })).toBeVisible()
  await expect.poll(async () => (await savedRow<{ current: { step: string }; plan: string }>(page, 'voyage:explore'))?.current.step).toBe('crew')
  expect((await savedRow<{ plan: string }>(page, 'voyage:explore'))?.plan).toBe('paint')
  await page.goto('#/explore')
  await expect(page.locator('main.th')).toHaveAttribute('data-town-pier', 'painted')
})

test('Exp1 voyage: an unreadable save opens a new game', async ({ page }) => {
  await page.goto('#/experiment/corrosion-exposure')
  await plant(page, [{ key: 'voyage:explore', value: { version: 1, current: { step: 'old' }, best: null } }])
  await expect(page.getByRole('heading', { name: 'Meet the ACME crew' })).toBeVisible()
})
