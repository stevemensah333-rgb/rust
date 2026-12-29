// Every game at tablet, small-window and desktop sizes: nothing spills off the
// page, no log table is cut off, and nothing written covers the experiment.
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'

const SIZES = [[1920, 1080], [1280, 640], [1160, 760], [1140, 700], [1024, 768], [1024, 560], [834, 1112], [768, 1024], [712, 500], [390, 844], [320, 568]] as const
const tap = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first().click()

/** What is wrong with the screen as it stands, in words. */
const problems = (page: Page) =>
  page.evaluate(() => {
    const bad: string[] = []
    const text = (e: Element) => (e.textContent ?? '').trim().slice(0, 30)
    if (document.documentElement.scrollWidth > innerWidth) bad.push('the page scrolls sideways')
    const stage = document.querySelector('.voyage-stage')!
    const s = stage.getBoundingClientRect()
    for (const e of stage.querySelectorAll('.voyage-tag, .foundry-rank, .foundry-signs, [class*="-label"], .voyage-board')) {
      const r = e.getBoundingClientRect()
      if (r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom) bad.push(`cut off: ${text(e)}`)
    }
    const over = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3
    for (const panel of stage.querySelectorAll('.foundry-rank, .foundry-signs'))
      for (const spot of stage.querySelectorAll('.voyage-spots li'))
        if (over(panel.getBoundingClientRect(), spot.getBoundingClientRect())) bad.push(`${text(panel)} covers ${text(spot)}`)
    for (const table of document.querySelectorAll<HTMLElement>('.foundry-rank')) {
      if (table.scrollWidth > table.clientWidth + 1) bad.push(`too wide: ${text(table)}`)
      if (table.scrollHeight > table.clientHeight + 1) bad.push(`too tall: ${text(table)}`)
    }
    return bad
  })
async function check(page: Page, where: string) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    // One frame for the media query, one for React, one for the picture.
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok)))))
    await expect.poll(() => problems(page), { message: `${where} at ${width}×${height}` }).toEqual([])
  }
  await page.setViewportSize({ width: 1280, height: 800 })
}
async function open(page: Page, lab: string) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`#/experiment/${lab}`)
  await expect(page.locator('.voyage-stage')).toHaveAttribute('data-status', 'ready', { timeout: 20_000 })
}
test.describe('games fit every window', () => {
  test.beforeEach(() => test.setTimeout(120_000))

  test('Experiment 1', async ({ page }) => {
    await open(page, 'corrosion-exposure')
    await check(page, 'crew')
    for (const c of ['anode', 'cathode', 'metallic path', 'electrolyte']) await tap(page, `Meet the ${c}`)
    await tap(page, 'Go to the test bench')
    await check(page, 'bench')
  })
  test('Experiment 2', async ({ page }) => {
    await open(page, 'mr-copper-miss-sulfate')
    await tap(page, /^Scrub/)
    await check(page, 'strips')
  })
  test('Experiment 3', async ({ page }) => {
    await open(page, 'fruit-juice-objective')
    for (const name of ['Start the job', 'Next', 'Next', 'Get an orange', 'Roll the orange', 'Make predictions', 'The test metal', 'Magnesium', 'Start testing']) await tap(page, name)
    await expect(page.locator('.bay-log')).toBeVisible()
    await check(page, 'voltage log')
  })
  test('Experiment 4', async ({ page }) => {
    await open(page, 'poly-coat')
    for (const name of ['Help the sellers', 'Set up the bench', 'Sand one half', 'Make predictions', 'Strong acid', 'Yes, it will attack it', 'Start testing']) await tap(page, name)
    await check(page, 'coating log')
  })
  test('Experiment 5', async ({ page }) => {
    await open(page, 'quick-silver')
    await tap(page, 'Start work')
    await tap(page, 'Make predictions')
    for (let i = 0; i < 3; i++) await tap(page, 'No, it will stay dark')
    await tap(page, 'Set up the spoons')
    await check(page, 'spoon log')
  })
  test('Experiment 6, and the picture moves beside the words on a tablet', async ({ page }) => {
    await open(page, 'silver-pennies')
    await tap(page, 'Start the last lab')
    await tap(page, 'Next')
    await tap(page, 'Go to the bench')
    await tap(page, /^Put on gloves/)
    await tap(page, 'Wire the battery')
    await check(page, 'leads')
    await tap(page, /^Zinc strip: connect/)
    await tap(page, 'Go on')
    await check(page, 'run log')
    await page.setViewportSize({ width: 1024, height: 768 })
    const [stage, talk] = [page.locator('.voyage-stage'), page.locator('.voyage-talk')]
    await expect.poll(async () => (await talk.boundingBox())!.x - (await stage.boundingBox())!.x).toBeGreaterThan(300)
    expect(Math.abs((await talk.boundingBox())!.y - (await stage.boundingBox())!.y)).toBeLessThan(12)
  })
})
test('the top bar keeps every control on screen on an upright tablet', async ({ page }) => {
  for (const width of [768, 800, 834, 1024]) {
    await page.setViewportSize({ width, height: 1024 })
    await page.goto('#/tasks')
    await expect(page.locator('.shell-progress')).toContainText('of 6')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0)
  }
})
