// C13 (V3 refinement playbook §32): accessibility and end-to-end journey QA.
// 1. A first-time learner, keyboard first, with no coaching: landing → the one
//    active task → predict before any reference is shown → record evidence →
//    back to the hub → a field task by the manual path → notebook → back up,
//    wipe and restore → finish one investigation → 1 of 6, exactly once.
// 2. Every student and teacher route, and all six benches: no axe violations
//    at desktop and phone sizes with reduced motion, no sideways scroll on a
//    phone and no uncaught errors. Remote calls are checked for every test by
//    the helpers fixture.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'
import { finishRemaining, runCondition, openOneCupBench, openSimpleVersion } from './labRun.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

/** Uncaught page errors and console errors seen during a test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

/** Presses Tab until the locator has focus (at most `max` presses). */
async function tabTo(page: Page, target: import('@playwright/test').Locator, max = 40) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((el) => el === document.activeElement)) return
  }
  throw new Error('the target never took keyboard focus')
}

const progress = (page: Page) => page.locator('header.app-bar .shell-progress')

test('C13: a first-time learner finds the task, predicts first, keeps evidence, and earns credit once', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'full journey is Chromium-scoped like the lab journeys; parts run on every browser in their own specs')
  test.setTimeout(120_000)
  const errors = watchErrors(page)
  await page.addInitScript(() => {
    try {
      localStorage.setItem('rust-coast:landing-view', '2d')
    } catch {
      // storage-blocked runs are covered elsewhere
    }
  })

  // Landing: the start action is reachable by keyboard alone.
  await page.goto('/')
  const start = page.getByRole('link', { name: /Start investigating/ })
  await tabTo(page, start)
  await page.keyboard.press('Enter')

  // Hub: 0 of 6, one objective, one action.
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(progress(page)).toContainText('0 of 6 investigations complete')
  const objective = page.getByRole('region', { name: 'Current objective' })
  await expect(objective).toContainText('Experiment 1: Corrosion Exposure')
  const go = objective.getByRole('link', { name: 'Start investigation' })
  await expect(go).toHaveCount(1)
  await go.focus()
  await page.keyboard.press('Enter')

  // Lab: a short briefing; no guide result is on screen before the learner predicts and runs.
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await expect(page.getByText(/Extensive visible reaction|Little visible change|o visible rust/)).toHaveCount(0)
  await openOneCupBench(page)
  await page.locator('[data-medium="saltWater"]').click()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await expect(page.getByRole('heading', { name: 'Your prediction' })).toBeVisible()
  // Running without a prediction is refused, out loud, and nothing runs.
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByText('Choose a prediction first.').first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: /What you noticed at the start/ })).toHaveCount(0)
  await page.getByLabel('Salt water', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()

  // Observation before explanation: the learner's own words at each look.
  await page.getByRole('textbox', { name: /What you noticed at the start/ }).fill('TEST: grey wool in clear salt water')
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
  await page.getByLabel('I could not tell').check()
  await page.getByRole('button', { name: 'Record observation' }).click()
  await page.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()
  // One liquid is never the whole investigation.
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)

  // Back to the hub: still 0 of 6, the investigation shows as started.
  await page.locator('.mission-exit a').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await expect(progress(page)).toContainText('0 of 6 investigations complete')
  await expect(page.locator('.task-row').filter({ hasText: 'Corrosion Exposure' })).toContainText(/In progress|Started|Continue/)

  // A field task by the manual path, with safety shown first; no photo needed.
  await page.locator('.task-row').filter({ hasText: 'Spot visible corrosion' }).getByRole('link', { name: /Open Field Scan/ }).click()
  await expect(page.locator('.fs-safety')).toContainText('Do not touch rusty, sharp or unstable things')
  await page.getByLabel('Describe it in your own words').fill('TEST: orange flakes on an old gate hinge.')
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It never changes your investigation count/)).toBeFocused()
  await expect(progress(page)).toContainText('0 of 6 investigations complete')

  // The notebook grows from both: the lab note and the field note.
  await page.goto('/#/student')
  await expect(page.locator('.hub-notebook-group').filter({ hasText: 'Corrosion Exposure' })).toContainText('TEST: grey wool in clear salt water')
  await expect(page.getByText('TEST: orange flakes on an old gate hinge.')).toBeVisible()

  // Back up, wipe, restore: the same work comes back and no credit appears.
  await page.goto('/#/data')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up my data' }).click()])
  const backupText = readFileSync((await download.path())!, 'utf8')
  expect(backupText).not.toContain('data:image')
  await page.getByRole('button', { name: 'Clear local data' }).click()
  await page.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByRole('status')).toHaveText('Local data cleared. A fresh explorer profile has been created.')
  await page.goto('/#/student')
  await expect(page.getByText('TEST: orange flakes on an old gate hinge.')).toHaveCount(0)
  await page.goto('/#/data')
  await page.getByLabel('Restore from a file').setInputFiles({ name: 'backup.rustcoast', mimeType: 'application/json', buffer: Buffer.from(backupText) })
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByRole('status')).toHaveText('Your data is restored.')
  await page.goto('/#/student')
  await expect(page.getByText('TEST: orange flakes on an old gate hinge.')).toBeVisible()
  await expect(page.locator('.hub-notebook-group').filter({ hasText: 'Corrosion Exposure' })).toContainText('TEST: grey wool in clear salt water')
  await expect(progress(page)).toContainText('0 of 6 investigations complete')

  // The restored Exp1 attempt resumes where it was (same attempt, not a new one).
  await page.goto('/#/tasks')
  await page.locator('.task-row').filter({ hasText: 'Corrosion Exposure' }).locator('a.task-go').click()
  await expect(page.locator('.labframe-look-now', { hasText: 'Now: 15–20-minute look' })).toBeVisible()

  // Finish one investigation from the direct catalogue: exactly one credit.
  await page.goto('/#/tasks')
  await page.locator('.task-row').filter({ hasText: 'Quick Silver' }).locator('a.task-go').click()
  await openSimpleVersion(page)
  await runCondition(page, 'quick-silver', 'contact')
  await page.getByRole('button', { name: 'Explain your results' }).click()
  for (const label of [
    /Touching completes an electrical path/,
    /silver compound \(mainly silver sulfide\) gains electrons/,
    /Aluminium atoms give up electrons/,
    /same electrolyte and soak but no touching path/,
    /need professional assessment/,
  ]) {
    await page.getByRole('radio', { name: label }).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
  await finishRemaining(page, 'quick-silver', ['noncontact'])
  await page.goto('/#/explore')
  await expect(progress(page)).toContainText('1 of 6 investigations complete')

  // Reopening it from the town and reloading changes nothing: still one.
  await page.goto('/#/explore')
  await page.locator('main .th-pin[data-location="restoration-studio"]').click()
  await page.locator('.th-selected').getByRole('link', { name: /investigation/ }).click()
  await expect(page.getByRole('heading', { name: /Quick Silver/ }).first()).toBeVisible()
  await page.reload()
  await page.goto('/#/explore')
  await expect(progress(page)).toContainText('1 of 6 investigations complete')
  await expect(page.locator('.shell-pip-done')).toHaveCount(1)
  // Field work never adds official credit.
  await page.goto('/#/tasks')
  await expect(page.getByRole('main').getByText('1 of 6 investigations complete')).toBeVisible()

  expect(errors, 'uncaught errors').toEqual([])
})

const ROUTES: readonly string[] = [
  '/',
  '/#/explore',
  '/#/tasks',
  '/#/field-scan',
  '/#/student',
  '/#/data',
  '/#/teacher',
  '/#/experiment/corrosion-exposure',
  '/#/experiment/mr-copper-miss-sulfate',
  '/#/experiment/fruit-juice-objective',
  '/#/experiment/poly-coat',
  '/#/experiment/quick-silver',
  '/#/experiment/silver-pennies',
]

for (const [label, size] of [
  ['desktop 1280×800', { width: 1280, height: 800 }],
  ['phone 390×844', { width: 390, height: 844 }],
] as const) {
  test(`C13: every route at ${label}, reduced motion — no axe violations, no sideways scroll, no errors`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'axe sweep is Chromium-scoped; per-screen axe checks run on every browser in their own specs')
    test.setTimeout(120_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize(size)
    await page.addInitScript(() => {
      try {
        localStorage.setItem('rust-coast:landing-view', '2d')
      } catch {
        // ignore
      }
    })
    const errors = watchErrors(page)
    const failures: string[] = []
    for (const route of ROUTES) {
      await page.goto(route)
      await expect(page.locator('h1').first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
      for (const v of results.violations) {
        failures.push(`${route}: ${v.id} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`)
      }
      if (size.width < 500) {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        if (overflow > 1) failures.push(`${route}: scrolls sideways by ${overflow}px`)
      }
    }
    expect(failures, 'accessibility and layout findings').toEqual([])
    expect(errors, 'uncaught errors').toEqual([])
  })
}

// A18: no clipped controls. The lab stage track fits a phone without hiding
// a stage off the edge, and the shell objective shows the whole name of the
// investigation at common laptop widths.
test('A18: every lab stage track fits at 320 and 390px with no stage off the edge', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 760 })
    for (const route of ROUTES.filter((r) => r.includes('/experiment/'))) {
      await page.goto(route)
      if (/corrosion-exposure|mr-copper|fruit-juice|poly-coat|quick-silver|silver-pennies/.test(route)) await openSimpleVersion(page)
      const track = page.locator('.labframe-stages')
      await expect(track).toBeVisible()
      expect(await track.evaluate((el) => el.scrollWidth - el.clientWidth), `${route} at ${width}px`).toBeLessThanOrEqual(1)
      await expect(track.getByRole('button')).toHaveCount(5)
    }
  }
})

test('A18: the shell objective shows the whole investigation name at 1200–1440px', async ({ page }) => {
  for (const width of [1200, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/#/student')
    const name = page.locator('.shell-objective-text strong')
    await expect(name).toHaveText('Experiment 1: Corrosion Exposure')
    const clipped = await name.evaluate((el) => {
      const box = el.closest('.shell-objective-text')!.getBoundingClientRect()
      return [...el.getClientRects()].some((r) => r.right > box.right + 1 || r.bottom > box.bottom + 1)
    })
    expect(clipped, `objective name clipped at ${width}px`).toBe(false)
  }
})
