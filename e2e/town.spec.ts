import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, seedProgress, test } from './helpers.ts'

// Old structure routes that never had a mission are scenery now (C05): no
// "being built" or "opens later" dead ends; they open the town hub, selecting
// the investigation the structure illustrates.
for (const [id, place] of [['bridge', null], ['pipeline', null], ['pier', 'harbour'], ['market', 'market']] as const) {
  test(`the old ${id} mission route opens the town hub${place ? ` at the ${place}` : ''}, with no dead end`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')
    await expect(page.getByText(/being built|opens later|coming soon/i)).toHaveCount(0)
    if (place) await expect(page.locator(`main .th-pin[data-location="${place}"]`)).toHaveAttribute('aria-pressed', 'true')
    // Back does not bounce into the old route: it was replaced, not pushed.
  })
}

test('the shipyard payoff links back with the restore hand-off', async ({ page }) => {
  await seedProgress(page, {
    id: 'explore:shipyard',
    profileId: 'explore',
    missionId: 'shipyard',
    status: 'solved',
    stars: 2,
    checkpoint: {
      version: 2,
      explainQuestionIds: ['shipyard-why-steel', 'shipyard-electrons'],
      state: {
        missionId: 'shipyard',
        step: 'payoff',
        tutorialDone: true,
        pair: ['Fe', 'Cu'],
        prediction: 'Fe',
        predictionGrade: 'right',
        dialYears: 0,
        explainIndex: 0,
        explainFirstTry: [true, true],
        explainDone: true,
        hint: null,
        fix: { anodes: null, paint: false },
        outcome: { lossUm: 1, level: 0, survives: true, failedAtYears: null, anodesRanOutAtYears: null, cost: 80, withinBudget: true },
        predictions: [{ questionId: 'shipyard-anode', correct: true }],
      },
    },
    predictions: [],
    updatedAt: 1,
    schemaVersion: 1,
  })
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/explore?restored=shipyard')
})

const SOLVED_SHIPYARD = {
  id: 'explore:shipyard',
  profileId: 'explore',
  missionId: 'shipyard',
  status: 'solved',
  stars: 2,
  checkpoint: null,
  predictions: [],
  updatedAt: 1,
  schemaVersion: 1,
}

// ---- The town hub (V3.1 A05) ----

// Mirrors src/content/investigations.ts and src/content/experiments.ts.
const PLACES = [
  ['harbour', 'Harbour waterfront', 'corrosion-exposure', 'The Rusting Pier', 'Experiment 1: Corrosion Exposure'],
  ['materials-workshop', 'Materials workshop', 'mr-copper-miss-sulfate', 'Materials workshop', 'Experiment 2: Mr. Copper and Miss Sulfate'],
  ['shipyard', 'Shipyard', 'fruit-juice-objective', 'Shipyard', 'Experiment 3: Fruit Juice Objective'],
  ['market', 'Market', 'poly-coat', 'Market', 'Experiment 4: Poly Coat'],
  ['restoration-studio', 'Restoration studio', 'quick-silver', 'Restoration studio', 'Experiment 5: Quick Silver'],
  ['plating-facility', 'Plating facility', 'silver-pennies', 'Plating facility', 'Experiment 6: Silver Pennies'],
] as const
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const pins = (page: Page) => page.locator('main .th-pin')
const pin = (page: Page, id: string) => page.locator(`main .th-pin[data-location="${id}"]`)
const list = (page: Page) => page.getByRole('region', { name: 'Six investigations' })
const selectedCard = (page: Page) => page.locator('.th-selected')
const status = (page: Page) => page.locator('main p[role="status"]')

async function openHub(page: Page) {
  await page.goto('#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(pins(page)).toHaveCount(6)
}

async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `axe violations at ${where}`).toEqual([])
}

async function expectPinsInside(page: Page) {
  const map = (await page.getByTestId('town-map').boundingBox())!
  for (const [id] of PLACES) {
    const box = (await pin(page, id).boundingBox())!
    expect(box.x, `${id} left`).toBeGreaterThanOrEqual(map.x - 1)
    expect(box.y, `${id} top`).toBeGreaterThanOrEqual(map.y - 1)
    expect(box.x + box.width, `${id} right`).toBeLessThanOrEqual(map.x + map.width + 1)
    expect(box.y + box.height, `${id} bottom`).toBeLessThanOrEqual(map.y + map.height + 1)
    // 43.9: Firefox reports a 44 px pin as 43.99998 px under its transform.
    expect(box.height, `${id} touch target`).toBeGreaterThanOrEqual(43.9)
    expect(box.width, `${id} touch target`).toBeGreaterThanOrEqual(43.9)
  }
}

test.describe('the town hub at 1366×768', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('six official places on the map and in the list, in experiment order', async ({ page }) => {
    await openHub(page)
    await expect(page.getByTestId('town-map')).toBeVisible()
    await expect(page.locator('main')).toHaveAttribute('data-layout', 'side')
    for (const [i, [id, place]] of PLACES.entries()) {
      await expect(pins(page).nth(i)).toHaveAttribute('data-location', id)
      await expect(pin(page, id)).toContainText(place)
      await expect(pin(page, id)).toContainText(String(i + 1))
    }
    const rows = list(page).getByRole('button')
    await expect(rows).toHaveCount(6)
    for (const [i, [, , , context, title]] of PLACES.entries()) {
      await expect(rows.nth(i)).toContainText(context)
      await expect(rows.nth(i)).toContainText(title)
    }
    await expect(list(page).getByRole('link', { name: 'See all tasks' })).toHaveAttribute('href', '#/tasks')
    await expectPinsInside(page)
  })

  test('every place opens its own official lab in the explore attempt, from the town', async ({ page }) => {
    await openHub(page)
    for (const [id, place, experimentId, context, title] of PLACES) {
      await pin(page, id).click()
      await expect(pin(page, id)).toHaveAttribute('aria-pressed', 'true')
      await expect(selectedCard(page)).toHaveAttribute('data-location', id)
      await expect(selectedCard(page)).toContainText(place)
      await expect(selectedCard(page).getByRole('heading', { level: 3 })).toHaveText(context === place ? title : context)
      await expect(selectedCard(page)).toContainText(title)
      const go = selectedCard(page).getByRole('link', { name: 'Start investigation' })
      await expect(go).toHaveAttribute('href', `#/experiment/${experimentId}?from=town`)
      await expect(status(page)).toHaveText(`${place} selected`)
    }
    // Opening one lands in its lab, and the way back is the town.
    await pin(page, 'market').click()
    await selectedCard(page).getByRole('link', { name: 'Start investigation' }).click()
    await expect(page.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
    const back = page.locator('.mission-exit a')
    await expect(back).toHaveText('Back to the town')
    await back.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    // The place chosen last stays selected on the way back.
    await expect(pin(page, 'market')).toHaveAttribute('aria-pressed', 'true')
  })

  test('a fresh learner sees 0 of 6, with the Rusting Pier as the one next objective', async ({ page }) => {
    await openHub(page)
    await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')
    await expect(page.locator('.th-progress-bar span[data-filled]')).toHaveCount(0)
    await expect(page.locator('main .th-pin[data-objective]')).toHaveCount(1)
    await expect(pin(page, 'harbour')).toHaveAttribute('data-objective', 'true')
    await expect(pin(page, 'harbour')).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedCard(page).getByRole('heading', { level: 3 })).toHaveText('The Rusting Pier')
    await expect(selectedCard(page)).toContainText('What conditions affect the corrosion of iron or steel?')
    await expect(selectedCard(page)).toContainText('Not started')
    for (const [id] of PLACES) await expect(pin(page, id)).toHaveAttribute('data-status', 'not-started')
  })

  test('no welcome message, star signs, coming-soon places or legacy missions', async ({ page }) => {
    await openHub(page)
    await expect(page.getByRole('region', { name: 'Welcome to Rust Coast' })).toHaveCount(0)
    await expect(page.getByText(/coming soon/i)).toHaveCount(0)
    await expect(page.getByText(/opens later/i)).toHaveCount(0)
    await expect(page.getByText(/\bstars?\b/i)).toHaveCount(0)
    await expect(page.locator('main a[href^="#/mission/"]')).toHaveCount(0)
    await expect(page.locator('main a[href^="#/experiment/"]')).toHaveCount(1)
  })

  test('a solved legacy town mission changes nothing on the hub', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(pins(page)).toHaveCount(6)
    await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')
    await expect(pin(page, 'shipyard')).toHaveAttribute('data-status', 'not-started')
  })

  test('the optional shipyard decision sits with Exp3 and is labelled optional', async ({ page }) => {
    await openHub(page)
    await pin(page, 'shipyard').click()
    const app = selectedCard(page).locator('.th-app')
    await expect(app).toContainText('Optional')
    await expect(app.getByRole('link')).toHaveAttribute('href', '#/challenge/shipyard-anode')
    await pin(page, 'harbour').click()
    await expect(selectedCard(page).locator('.th-app')).toHaveCount(0)
  })

  test('keyboard: pins, then the selected place, then the list; Enter and Space select', async ({ page }) => {
    await openHub(page)
    await pin(page, 'harbour').focus()
    await page.keyboard.press('Tab')
    await expect(pin(page, 'materials-workshop')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(pin(page, 'materials-workshop')).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Space')
    await expect(pin(page, 'shipyard')).toHaveAttribute('aria-pressed', 'true')
    // The focus ring is visible on a pin.
    const outline = await pin(page, 'shipyard').evaluate((el) => getComputedStyle(el).outlineStyle)
    expect(outline).not.toBe('none')
    // A list row selects the same place as its pin.
    const row = list(page).getByRole('button', { name: /Restoration studio/ })
    await row.focus()
    await page.keyboard.press('Enter')
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(pin(page, 'restoration-studio')).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/quick-silver?from=town')
  })

  test('the hub fits the window with no page scrollbars', async ({ page }) => {
    await openHub(page)
    const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth > innerWidth, y: document.documentElement.scrollHeight > innerHeight }))
    expect(overflow).toEqual({ x: false, y: false })
  })

  test('the view choice is remembered across reloads', async ({ page }) => {
    await openHub(page)
    await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
    // With no WebGL at all the hub offers no switch, only the map.
    const offered = await page.getByRole('button', { name: '3D model' }).count()
    test.skip(offered === 0, 'No WebGL in this browser: only the map is offered')
    await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: '3D model' }).click()
    expect(await page.evaluate(() => localStorage.getItem('rust-coast:town-view'))).toBe('3d')
    await page.reload()
    await expect(pins(page)).toHaveCount(6)
    // Some headless engines report WebGL until a scene actually fails to start; after that reload
    // they truly have none, so only the map is offered. The choice itself is still remembered.
    if ((await page.getByRole('button', { name: '3D model' }).count()) === 0) {
      await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
      expect(await page.evaluate(() => localStorage.getItem('rust-coast:town-view'))).toBe('3d')
      return
    }
    await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Flat map' }).click()
    await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
    await page.reload()
    await expect(pins(page)).toHaveCount(6)
    await expect(page.getByTestId('town-map')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('rust-coast:town-view'))).toBe('2d')
    // As above: an engine that lost WebGL offers only the map, which is the remembered choice anyway.
    if ((await page.getByRole('button', { name: 'Flat map' }).count()) > 0) {
      await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
    }
  })

  test('with storage blocked the hub still shows all six places, unstarted, beside the storage warning', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { get: () => undefined })
    })
    await page.goto('#/explore')
    await expect(page.getByRole('alert').first()).toContainText("can't save your progress")
    await expect(pins(page)).toHaveCount(6)
    for (const [id] of PLACES) await expect(pin(page, id)).toHaveAttribute('data-status', 'not-started')
    await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=town')
  })
})

test.describe('the town hub, device decision', () => {
  test('[render-default] a software-rendered desktop starts on the map; WebGL alone is not enough for 3D', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Chromium runs WebGL on SwiftShader here; other engines report their renderer differently')
    await page.setViewportSize({ width: 1366, height: 768 })
    await openHub(page)
    await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
    await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => localStorage.getItem('rust-coast:town-view'))).toBeNull()
  })

  test('[render-default] a portrait phone gets the illustrated map, with no 3D on offer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHub(page)
    await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
    await expect(page.getByRole('button', { name: '3D model' })).toHaveCount(0)
  })
})

test.describe('the town hub on phones', () => {
  test('portrait 390×844: map, then the selected place, then the list; big pins; no sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHub(page)
    await expect(page.locator('main')).toHaveAttribute('data-layout', 'stack')
    await expectPinsInside(page)
    const map = (await page.getByTestId('town-map').boundingBox())!
    const card = (await selectedCard(page).boundingBox())!
    const listBox = (await list(page).boundingBox())!
    expect(card.y).toBeGreaterThan(map.y + map.height - 1)
    expect(listBox.y).toBeGreaterThan(card.y)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    // Small maps show the number on each pin and the name on the selected one.
    await expect(pin(page, 'market').locator('.th-pin-name')).toHaveCount(0)
    await pin(page, 'market').tap().catch(() => pin(page, 'market').click())
    await expect(pin(page, 'market').locator('.th-pin-name')).toHaveText(/Market/)
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/poly-coat?from=town')
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))
    if (webgl) await expect(page.getByText('Turn your phone sideways to see the town in 3D.')).toBeVisible()
  })

  test('landscape 844×390: the map beside the panel, 3D offered in the panel where WebGL exists', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await openHub(page)
    await expect(page.locator('main')).toHaveAttribute('data-layout', 'side')
    await expectPinsInside(page)
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'))
    const switcher = page.locator('.th-panel').getByRole('group', { name: 'Town view' })
    await expect(switcher).toHaveCount(webgl ? 1 : 0)
  })

  test('turning a phone keeps the selected place', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openHub(page)
    await pin(page, 'plating-facility').click()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('main')).toHaveAttribute('data-layout', 'side')
    await expect(pin(page, 'plating-facility')).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedCard(page)).toHaveAttribute('data-location', 'plating-facility')
  })
})

test('no axe violations on the hub at 1366×768, 1024×768, 844×390 and 390×844', async ({ page }) => {
  for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [390, 844]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('about:blank')
    await openHub(page)
    await expectNoAxeViolations(page, `hub at ${width}×${height}`)
    await pin(page, 'shipyard').click()
    await expectNoAxeViolations(page, `hub at ${width}×${height}, shipyard selected`)
  }
})

test.describe('the town hub with reduced motion', () => {
  test.use({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  test('pins have no transitions', async ({ page }) => {
    await openHub(page)
    const t = await pin(page, 'harbour').evaluate((el) => getComputedStyle(el).transitionDuration)
    expect(t.split(',').every((d) => parseFloat(d) === 0)).toBe(true)
  })
})

// ---- The student shell (A03) ----

const SIZES = [[1366, 768], [1024, 768], [844, 390], [390, 844]] as const
const bar = (page: Page) => page.locator('header.app-bar')
const count = (page: Page) => bar(page).locator('.shell-progress')

test.describe('the student shell (A03)', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('progress counts only official investigations: a solved legacy town mission is not one of six', async ({ page }) => {
    await page.goto('#/explore')
    await expect(count(page)).toHaveText('0 of 6 investigations complete')
    await expect(count(page).locator('.shell-pip')).toHaveCount(6)
    await expect(count(page).locator('.shell-pip-done')).toHaveCount(0)
    await expect(bar(page).getByRole('link', { name: 'Rust Coast' })).toHaveAttribute('href', '#/')
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(count(page)).toHaveText('0 of 6 investigations complete')
    await expect(count(page).locator('.shell-pip-done')).toHaveCount(0)
  })

  test('the shell shows Explore, Tasks and Notebook, with Your data and sound secondary', async ({ page }) => {
    await page.goto('#/explore')
    const nav = bar(page).getByRole('navigation', { name: 'Student pages' })
    await expect(nav.getByRole('link')).toHaveText(['Explore', 'Tasks', 'Notebook'])
    await expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '#/explore')
    await expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '#/tasks')
    await expect(nav.getByRole('link', { name: 'Notebook' })).toHaveAttribute('href', '#/student')
    // No dead Field Scan tab before Field Scan exists.
    await expect(bar(page).getByRole('link', { name: /Field Scan/ })).toHaveCount(0)
    await bar(page).getByRole('link', { name: 'Your data' }).click()
    await expect(page).toHaveURL(/\/#\/data$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
    await expect(bar(page).getByRole('link', { name: 'Your data' })).toHaveAttribute('aria-current', 'page')
  })

  test('one current objective with one resume action, from the task projection', async ({ page }) => {
    await page.goto('#/explore')
    const objective = page.getByRole('region', { name: 'Current objective' })
    await expect(objective).toContainText('Experiment 1: Corrosion Exposure')
    await expect(objective.getByRole('link')).toHaveCount(1)
    await expect(objective.getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=tasks')
    // Tasks shows the objective in its own list instead of repeating the strip.
    await bar(page).getByRole('link', { name: 'Tasks' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Current objective' })).toHaveCount(0)
  })

  test('shell links take keyboard focus in order, with the current place marked', async ({ page }) => {
    await page.goto('#/tasks')
    const nav = bar(page).getByRole('navigation', { name: 'Student pages' })
    await expect(nav.getByRole('link', { name: 'Tasks' })).toHaveAttribute('aria-current', 'page')
    await bar(page).getByRole('link', { name: 'Rust Coast' }).focus()
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('link', { name: 'Explore' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('link', { name: 'Tasks' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(nav.getByRole('link', { name: 'Notebook' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(bar(page).getByRole('link', { name: 'Your data' })).toBeFocused()
  })

  test('on a phone the places become a labelled tab bar at the bottom that never hides content', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('#/tasks')
    const nav = page.getByRole('navigation', { name: 'Student pages' })
    const box = (await nav.boundingBox())!
    expect(Math.round(box.y + box.height)).toBe(844)
    for (const name of ['Explore', 'Tasks', 'Notebook']) {
      const link = (await nav.getByRole('link', { name }).boundingBox())!
      expect(link.height, `${name} target`).toBeGreaterThanOrEqual(44)
    }
    // The page reserves room for the bar, so the last row scrolls clear of it.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const last = (await page.locator('.task-row').last().boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual(box.y)
  })

  test('the teacher workspace gets the plain band, with no student HUD', async ({ page }) => {
    await page.goto('#/teacher')
    await expect(bar(page)).toBeVisible()
    await expect(bar(page).getByRole('navigation', { name: 'Student pages' })).toHaveCount(0)
    await expect(count(page)).toHaveCount(0)
    await expect(bar(page).getByRole('link', { name: 'Student view' })).toHaveAttribute('href', '#/explore')
  })

  test('no axe violations in the shell, at every size', async ({ page }) => {
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await page.goto('about:blank')
      await page.goto('#/explore')
      await expect(count(page)).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Explore' })).toBeVisible()
      await expectNoAxeViolations(page, `shell at ${width}×${height}`)
    }
    for (const hash of ['#/tasks', '#/student', '#/teacher', '#/data']) {
      await page.goto(hash)
      await expect(bar(page)).toBeVisible()
      await expectNoAxeViolations(page, hash)
    }
  })
})

