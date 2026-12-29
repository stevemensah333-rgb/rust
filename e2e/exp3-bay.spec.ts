// Experiment 3 as the electrical bay game: a full play-through with real
// clicks and a real drag, saved progress, old saves, phones and accessibility.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { openSimpleVersion, runCondition } from './labRun.ts'

const LAB = '#/experiment/fruit-juice-objective'
const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()
const axe = async (page: Page, where: string) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(violations.map((v) => v.id), where).toEqual([])
}
async function toTests(page: Page) {
  await tap(page, 'Start the job')
  await tap(page, 'Next')
  await tap(page, 'Next')
  await tap(page, 'Get an orange')
  await tap(page, 'Roll the orange')
  await tap(page, 'Make predictions')
  await tap(page, 'The test metal')
  await tap(page, 'Magnesium')
  await tap(page, 'Start testing')
}
async function dragOn(page: Page, from: ReturnType<Page['locator']>, to: ReturnType<Page['locator']>) {
  const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!]
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await page.mouse.up()
}

test('Exp3 bay: a full game completes the official lab, pays the intern and gives a certificate', async ({ page }) => {
  test.setTimeout(150_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(LAB)
  await expect(page.getByRole('heading', { name: 'Welcome to the electrical bay' })).toBeVisible()
  await expect(page.locator('.voyage-stage')).toHaveAttribute('data-status', 'ready')
  await toTests(page)

  // The first strip goes in by dragging. The leads start the wrong way round.
  const meter = page.locator('.bay-meter')
  await dragOn(page, page.locator('[data-drag="Al"]'), page.locator('[data-drop="orange"]'))
  await expect(meter).toContainText('−0.920 V')
  await expect(page.getByRole('button', { name: 'Record this reading' })).toHaveCount(0)
  await tap(page, 'Swap the leads')
  await expect(meter).toContainText('0.920 V')
  await expect(meter).not.toContainText('−')
  await axe(page, 'testing')
  await tap(page, 'Record this reading')
  for (const [m, shown] of [['Iron nail', '0.550 V'], ['Lead', '0.280 V'], ['Magnesium', '1.800 V'], ['Tin', '0.400 V'], ['Zinc', '0.820 V'], ['Copper', '0.000 V'], ['Glass rod', 'No reading']] as const) {
    await tap(page, new RegExp(`^${m}: Put`))
    await expect(meter).toContainText(shown)
    await tap(page, 'Record this reading')
  }
  await expect(page.locator('.is-points dd')).toHaveText('60')

  // The log asks for the learner's own words first.
  await tap(page, 'Rank the metals')
  await expect(page.getByText('Kwesi wants your own words.')).toBeVisible()
  await page.locator('#bay-log').fill('Glass gave nothing at all.')
  await tap(page, 'Rank the metals')

  // A wrong order first, then two places swapped.
  const order = ['Aluminium', 'Magnesium', 'Zinc', 'Iron nail', 'Tin', 'Lead']
  await dragOn(page, page.locator('.voyage-spots [data-drag="Al"]'), page.locator('[data-drop="slot:0"]'))
  for (const [i, m] of order.entries()) {
    if (i === 0) continue
    await tap(page, new RegExp(`^${m}: \\d`))
    await tap(page, new RegExp(`: Place ${i + 1}$`))
  }
  await tap(page, 'Check my ranking')
  await expect(page.getByText('Not yet: 4 of 6 in the right place.')).toBeVisible()
  await tap(page, /Magnesium .*: Place 2$/)
  await tap(page, /Aluminium .*: Place 1$/)
  // The metal that was there goes back to the tray.
  await tap(page, /^Aluminium: \d/)
  await tap(page, /: Place 2$/)
  await axe(page, 'ranking')
  await tap(page, 'Check my ranking')
  await expect(page.locator('.is-points dd')).toHaveText('110')

  // Progress survives closing the page.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Wake up the beacon' })).toBeVisible()
  await tap(page, '3.600 V')
  await expect(meter).toContainText('3.600 V')
  await tap(page, 'Next')
  await tap(page, '5.400 V')
  await tap(page, 'Next')
  await tap(page, 'To the magnesium end')
  await expect(page.getByText(/^Still dark/)).toBeVisible()
  await tap(page, 'To the copper end')
  await tap(page, 'Next')
  await tap(page, '7.200 V')
  await expect(page.getByText(/A real LED also needs enough current/)).toBeVisible()
  await tap(page, 'Look at two real cases')
  for (const [i, a] of ['The aluminium', /^Keep the metals apart/, 'The iron frame', /^The barrier broke down/].entries()) {
    await tap(page, a)
    if (i === 1) await expect(page.getByText('Zinc anode')).toBeVisible()
    if (i === 3) await axe(page, 'case')
    await tap(page, i === 3 ? 'Answer Kwesi’s last questions' : 'Next')
  }
  for (const [i, a] of [/^The two strips have different/, /^Electrons travel through the metal/, 'From the anode to the cathode.', null, /^The reading changes sign/, /^No complete circuit/, /^Essentially no current/, /^The zinc corrodes/].entries()) {
    if (a) await tap(page, a)
    else {
      for (const x of [/Electrons arrive/, /The anode metal/, /Electrons travel/]) await tap(page, x)
      await tap(page, 'Check the order')
      await expect(page.getByText(/^Not quite/)).toBeVisible()
      for (const x of [/The anode metal/, /Electrons travel/, /Electrons arrive/]) await tap(page, x)
      await tap(page, 'Check the order')
    }
    await tap(page, i === 7 ? 'Hand in your report' : 'Next')
  }

  await expect(page.getByRole('heading', { name: 'The dock is safe!' })).toBeVisible()
  await expect(page.locator('.foundry-slip .is-total')).toContainText('$385')
  const cert = page.getByRole('region', { name: 'Certificate of completion' })
  await expect(cert).toContainText('Shipyard intern')
  await expect(cert).toContainText('not a professional qualification')
  await expect(page.getByText('Experiment 3 complete.')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/guide/i)
  await axe(page, 'payday')
  await page.goto('#/tasks')
  await expect(page.locator('main').getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp3 bay: an old or unreadable save still opens the game, never the plain version', async ({ page }) => {
  await page.goto(LAB)
  await openSimpleVersion(page)
  await runCondition(page, 'fruit-juice-objective', 'mg')
  for (const value of [{ version: 1, current: { step: 'old' }, best: null }, null]) {
    await page.evaluate(async (v) => {
      const { name } = (await indexedDB.databases()).find((d) => d.name?.startsWith('rust-coast'))!
      const db = await new Promise<IDBDatabase>((ok) => {
        const r = indexedDB.open(name!)
        r.onsuccess = () => ok(r.result)
      })
      await new Promise<void>((ok) => {
        const store = db.transaction('meta', 'readwrite').objectStore('meta')
        const r = v === null ? store.delete('bay:explore') : store.put({ key: 'bay:explore', value: v, schemaVersion: 4 })
        r.onsuccess = () => ok()
      })
      db.close()
    }, value)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Welcome to the electrical bay' })).toBeVisible()
    await expect(page.locator('.labframe-stages')).toHaveCount(0)
  }
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp3 bay: fits a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto(LAB)
    await toTests(page)
    for (const b of await page.locator('.voyage-spots [data-drag]').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(24)
    await tap(page, /^Lead: Put/)
    await expect(page.locator('.bay-meter')).toContainText('−0.280 V')
    expect(await page.locator('.bay-meter').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await axe(page, 'phone')
  })
