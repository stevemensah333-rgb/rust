// Experiment 2 as the foundry game: a full play-through by drag, tap and
// keyboard, saved progress, old saves, phones and accessibility.
import { expect, flushSaves, stageSettled, test, settleAnimations } from './helpers.ts'
import AxeBuilder from '@axe-core/playwright'
import { plant } from './labRun.ts'

const EXPLAIN_LABELS: readonly RegExp[] = [
  /Metals above copper in the activity order/,
  /The specimen metal is oxidised/,
  /The blue is dissolved copper ions/,
  /Activity order is about tendency to react/,
  /The coating is copper metal deposited/,
  /Both sit just above copper/,
]

test('Exp2 foundry: work to payday by drag, tap and keyboard, and the lab completes once', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  const main = page.getByRole('main')
  const tap = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  const check = async (step: string, early = false) => {
    await settleAnimations(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`), step).toEqual([])
    const text = await main.innerText()
    expect(text, step).not.toMatch(/guide/i)
    // The hidden metal stays hidden until the learner finds it.
    if (early) expect(text, step).not.toMatch(/copper|sulfate/i)
  }
  const drag = async (from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) => {
    const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!]
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x, a.y - 30, { steps: 4 })
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 })
    await page.mouse.up()
  }
  await stageSettled(page)
  await check('clean', true)
  await tap('Scrub the strips with steel wool')

  const metals = ['Aluminium', 'Iron nail', 'Lead', 'Magnesium', 'Tin', 'Zinc']
  const strip = (m: string) => page.getByRole('button', { name: new RegExp(`${m}: Pick up`, 'i') })
  await drag(strip('Aluminium'), page.locator('[data-drop="tube:0"]'))
  await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
  // A drop outside every tube changes nothing.
  await drag(strip('Zinc'), page.locator('.voyage-title'))
  await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
  await strip('Iron nail').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Iron nail picked up. Now tap a tube.')).toBeVisible()
  await page.getByRole('button', { name: /Tube 2 .*put it here/ }).focus()
  await page.keyboard.press('Enter')
  for (const [i, m] of metals.entries()) if (i > 1) {
    await strip(m).click()
    await page.getByRole('button', { name: new RegExp(`Tube ${i + 1} .*put it here`) }).click()
  }
  await check('loaded', true)
  await tap('All loaded. Make predictions')
  await tap('A new coat forms on it')
  await tap('Same for the rest')
  await tap('Start the 10-minute timer')
  await expect(page.getByText('Tube 1: aluminium. Tick everything you see.')).toBeVisible({ timeout: 20_000 })
  await check('record', true)
  for (const seen of [['Reddish-brown coat', 'Blue fading', 'Slow to start'], ['Reddish-brown coat'], ['Little or no change'], ['Bubbles', 'Reddish-brown coat'], ['Cloudy liquid']]) {
    for (const x of seen) await tap(x)
    await tap('Record this tube')
  }
  // Unfinished work survives a reload.
  await flushSaves(page)
  await page.reload()
  await tap('I could not tell')
  await expect(page.locator('.is-points dd')).toHaveText('40')
  await tap('Rank the metals')
  await expect(page.locator('.voyage-reply')).toContainText('Afua wants your own words')
  await page.getByRole('textbox', { name: /^Foundry log/ }).fill('TEST: magnesium fizzed, lead did nothing')
  await check('log', true)
  await tap('Rank the metals')

  const tube = (m: string) => page.locator('.voyage-spots').getByRole('button', { name: new RegExp(`^${m}`) })
  const slot = (n: number) => page.locator(`[data-drop="slot:${n - 1}"]`)
  await drag(tube('Magnesium'), slot(1))
  await expect(slot(1)).toContainText('Magnesium')
  for (const [i, m] of ['Zinc', 'Aluminium', 'Iron nail', 'Lead', 'Tin'].entries()) {
    await tube(m).click()
    await slot(i + 2).getByRole('button').click()
  }
  await tap('Check my ranking')
  await expect(page.locator('.voyage-reply')).toContainText('4 of 6 in the right place')
  await check('ranking', true)
  await drag(slot(3).getByRole('button'), slot(2))
  await tube('Zinc').click()
  await slot(3).getByRole('button').click()
  await tap('Check my ranking')
  // Lead above tin is accepted: the tubes cannot separate them.
  await expect(page.getByRole('heading', { name: 'There is a seventh metal' })).toBeVisible()
  await tap('Rust')
  await expect(page.locator('.voyage-reply')).toContainText('Rust needs iron')
  await tap('Copper')
  await check('hidden')
  await tap('See how it got there')
  for (let i = 0; i < 3; i++) await tap('Next')
  await check('story')
  await tap('Try some reactions')
  for (const [i, yes] of [false, true, false, true].entries()) {
    if (i === 0) {
      await tap('Yes, they react')
      await expect(page.locator('.voyage-reply')).toContainText('Not quite')
    }
    await tap(yes ? 'Yes, they react' : 'No reaction')
    if (i === 1) await check('card')
    await tap('Next')
  }
  const asked = [...EXPLAIN_LABELS, /This order ranks metals by displacing copper/]
  for (const [i, a] of asked.entries()) {
    await tap(a)
    await tap(i < asked.length - 1 ? 'Next' : 'Hand in your report')
  }
  // Payday, and no sailing: the ship belongs to Experiment 1.
  await expect(page.getByRole('heading', { name: 'Well done, intern!' })).toBeVisible()
  await expect(page.locator('.foundry-slip .is-total')).toContainText('$310')
  await expect(page.getByText('Your best: 330 points, 2 of 3 stars')).toBeVisible()
  await expect(page.getByText('Experiment 2 complete.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Career card: Materials engineer' })).toContainText('What they studied')
  await expect(main).not.toContainText(/sail|harbour|captain/i)
  await check('payday')
  await page.getByRole('link', { name: 'Back to town' }).click()
  await expect(main.getByText('1 of 6 investigations complete')).toBeVisible()
})

test('Exp2 foundry: an old or unreadable save still opens the game', async ({ page }) => {
  await page.goto('#/experiment/mr-copper-miss-sulfate')
  // The first preview's record, with its sailing step, and then no record at all.
  for (const value of [{ version: 1, current: { step: 'dock', anode: 'Zn' }, best: null }, null]) {
    await plant(page, [{ key: 'foundry:explore', value }])
    await expect(page.getByRole('heading', { name: 'Your first day at the foundry' })).toBeVisible()
  }
})

for (const [width, height] of [[390, 844], [320, 640]] as const)
  test(`Exp2 foundry: fits a ${width}px phone and loads by touch-sized taps`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('#/experiment/mr-copper-miss-sulfate')
    await page.getByRole('button', { name: 'Scrub the strips with steel wool' }).click()
    for (const b of await page.locator('[data-drag]').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(30)
    await page.getByRole('button', { name: /Lead: Pick up/i }).click()
    await page.getByRole('button', { name: /Tube 6 .*put it here/ }).click()
    await expect(page.getByText('1 of 6 tubes loaded')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await settleAnimations(page)
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([])
  })
