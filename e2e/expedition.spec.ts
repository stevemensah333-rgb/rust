// V3.2 G03-G05: the learner's rank in the hub, the "Your expedition" block in
// the Notebook, and the one-time notice when something new is earned. All of
// it is read from saved lab work; the notice is said once per device and
// learner, and never again after a reload.
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { completeExp1 } from './labRun.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const notice = (page: Page) => page.getByTestId('achievement-notice')
const noticeStatus = (page: Page) => notice(page).getByRole('status')
const expedition = (page: Page) => page.getByTestId('notebook-expedition')

async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `axe violations at ${where}`).toEqual([])
}

async function openHub(page: Page) {
  await page.goto('#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
}

/** The page's check is done and nothing new was announced. */
async function expectQuiet(page: Page) {
  await expect(notice(page)).toHaveAttribute('data-synced', '')
  await expect(notice(page)).not.toHaveAttribute('data-open', '')
  await expect(noticeStatus(page)).toHaveText('')
}

test.describe('a fresh learner', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('the hub shows the first rank under the progress, with no notice', async ({ page }) => {
    await openHub(page)
    await expect(page.getByTestId('hub-rank')).toHaveText('Rank: Coastal Observer')
    await expectQuiet(page)
  })

  test('the Notebook shows rank, marks and every achievement with how to earn it, as lists', async ({ page }) => {
    await page.goto('#/student')
    const block = expedition(page)
    await expect(block.getByRole('heading', { level: 2, name: 'Your expedition' })).toBeVisible()
    await expect(block.getByTestId('notebook-rank')).toHaveText('Rank Coastal Observer')
    await expect(block).toContainText('Next rank: Junior Investigator. Finish 1 more lab.')
    await expect(block).toContainText('0 of 6 investigations complete')
    const marks = block.getByRole('list').first()
    await expect(marks.getByRole('listitem')).toHaveCount(6)
    await expect(marks.locator('[data-experiment="corrosion-exposure"]')).toContainText('Not completed yet')
    // Only labs with a town decision can be applied; the shipyard (Exp3) has one.
    await expect(marks.locator('[data-experiment="fruit-juice-objective"]')).toContainText('Not applied in town yet')
    await expect(marks.locator('[data-experiment="poly-coat"]')).toContainText('No town decision for this lab')
    await expect(block).toContainText('0 of 8 earned')
    const collection = block.locator('ul.hub-achievements')
    await expect(collection.getByRole('listitem')).toHaveCount(8)
    await expect(collection.locator('[data-earned]')).toHaveCount(0)
    const detective = collection.locator('[data-achievement="corrosion-detective"]')
    await expect(detective).toContainText('Corrosion detective · Not earned yet')
    await expect(detective).toContainText('Finish the Rusting Pier lab.')
    await expectQuiet(page)
    await expectNoAxeViolations(page, 'notebook, fresh learner')
  })
})

test.describe('finishing Experiment 1', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('announces Corrosion detective and the new rank once, never again after reload; the Notebook shows them', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
    test.setTimeout(150_000)
    await openHub(page)
    await expectQuiet(page)
    await page.locator('.th-selected').getByRole('link', { name: 'Start investigation' }).click()
    await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
    await completeExp1(page)
    await page.locator('.mission-exit a').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()

    // Said once, through the polite status line, in a small toast.
    await expect(notice(page)).toHaveAttribute('data-open', '')
    await expect(noticeStatus(page)).toContainText('Corrosion detective')
    await expect(noticeStatus(page)).toContainText('New rank: Junior Investigator.')
    await expect(noticeStatus(page)).toHaveAttribute('role', 'status')
    await expect(page.getByTestId('hub-rank')).toHaveText('Rank: Junior Investigator')
    await expectNoAxeViolations(page, 'hub with the notice')

    // Phones: the toast sits above the tab bar, inside the screen, with no sideways scroll.
    await page.setViewportSize({ width: 390, height: 844 })
    const box = (await notice(page).boundingBox())!
    const tabs = (await page.locator('.shell-places').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y + box.height).toBeLessThanOrEqual(tabs.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.setViewportSize({ width: 1366, height: 768 })

    // Keyboard: Escape closes it from inside; the close button works with Enter; focus goes to the heading.
    await notice(page).getByRole('link', { name: 'See your expedition' }).focus()
    await page.keyboard.press('Escape')
    await expect(notice(page)).not.toHaveAttribute('data-open', '')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeFocused()

    // Reload: already announced on this device, so nothing is said again.
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expectQuiet(page)
    await expect(page.getByTestId('hub-rank')).toHaveText('Rank: Junior Investigator')

    // The Notebook: same evidence, no second notice.
    await page.locator('.shell-places').getByRole('link', { name: 'Notebook' }).click()
    const block = expedition(page)
    await expect(block.getByTestId('notebook-rank')).toHaveText('Rank Junior Investigator')
    await expect(block).toContainText('Next rank: Harbour Detective. Finish 1 more lab.')
    await expect(block).toContainText('1 of 6 investigations complete')
    await expect(block.locator('[data-experiment="corrosion-exposure"]')).toContainText('Completed')
    await expect(block.locator('ul.hub-achievements [data-achievement="corrosion-detective"]')).toHaveAttribute('data-earned', 'true')
    await expect(block.locator('ul.hub-achievements [data-achievement="corrosion-detective"]')).toContainText('Earned')
    await expect(block.locator('ul.hub-achievements [data-achievement="metal-master"]')).toContainText('Not earned yet')
    await expectQuiet(page)
    await expectNoAxeViolations(page, 'notebook after Exp1')
  })

  test('the close button works from the keyboard', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped')
    test.setTimeout(150_000)
    await openHub(page)
    await expectQuiet(page)
    await page.goto('#/experiment/corrosion-exposure?from=town')
    await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
    await completeExp1(page)
    await page.goto('#/tasks')
    await expect(notice(page)).toHaveAttribute('data-open', '')
    await notice(page).getByRole('button', { name: 'Close this message' }).focus()
    await page.keyboard.press('Enter')
    await expect(notice(page)).not.toHaveAttribute('data-open', '')
    await expect(page.locator('main h1')).toBeFocused()
    await page.goto('#/explore')
    await expectQuiet(page)
  })
})
