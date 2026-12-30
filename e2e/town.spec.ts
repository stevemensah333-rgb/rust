import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, startLabAttempt, test } from './helpers.ts'
import { completeExp1, finishLab } from './labRun.ts'

// Old mission routes are gone (the pre-cKit shipyard mission retired on
// 2026-12-23; the others were scenery since C05): no
// "being built" or "opens later" dead ends; they open the town hub, selecting
// the investigation the structure illustrates.
for (const [id, place] of [['shipyard', 'shipyard'], ['bridge', null], ['pipeline', null], ['pier', 'harbour'], ['market', 'market']] as const) {
  test(`the old ${id} mission route opens the town hub${place ? ` at the ${place}` : ''}, with no dead end`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')
    await expect(page.getByText(/being built|opens later|coming soon/i)).toHaveCount(0)
    if (place) await expect(page.locator(`main .th-pin[data-location="${place}"]`)).toHaveAttribute('aria-pressed', 'true')
    // Back does not bounce into the old route: it was replaced, not pushed.
  })
}

test('the old mission notebook route opens the town hub at the shipyard', async ({ page }) => {
  await page.goto('#/notebook/shipyard')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('aria-pressed', 'true')
})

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

  test('the optional shipyard decision sits with Exp3, opens after Exp3, and is labelled optional', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the full Exp3 run is Chromium-scoped, like exp3-journey')
    test.setTimeout(120_000)
    await openHub(page)
    await pin(page, 'shipyard').click()
    const app = selectedCard(page).locator('.th-app')
    // Owner ruling (24 Dec): each decision opens after its own lab.
    await expect(app).toHaveCount(0)
    await page.goto('#/experiment/fruit-juice-objective?from=town')
    await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
    await finishLab(page, 'fruit-juice-objective')
    await openHub(page)
    await pin(page, 'shipyard').click()
    await expect(app).toContainText('Optional')
    await expect(app.getByRole('link')).toHaveAttribute('href', '#/challenge/shipyard-anode')
    // The harbour offers no separate decision: Exp1's is in its game.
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

// ---- The expedition route (V3.2, docs/progression-rules.md) ----

const route = (page: Page) => page.getByTestId('town-route')

test.describe('the expedition route at 1366×768', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('a fresh learner: stop 1 is next and open, stops 2–6 are locked, and the map draws the route ahead', async ({ page }) => {
    await openHub(page)
    await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'available')
    await expect(pin(page, 'harbour')).toHaveAttribute('data-next', 'true')
    await expect(pin(page, 'harbour').locator('.th-pin-next')).toHaveText('Next stop')
    await expect(page.locator('main .th-pin[data-next]')).toHaveCount(1)
    for (const [i, [id]] of PLACES.entries()) {
      if (i === 0) continue
      await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')
      // A shape, not colour alone: the lock badge.
      await expect(pin(page, id).locator('.th-pin-badge [data-glyph="lock"]')).toHaveCount(1)
      await expect(pin(page, id)).toHaveAccessibleName(new RegExp(`Stop ${i + 1} of 6, locked: finish stop ${i} first`))
    }
    await expect(pin(page, 'harbour')).toHaveAccessibleName(/^Harbour waterfront\s*, Stop 1 of 6, ready to start, next stop$/)
    // The list says each state in words too.
    const rows = list(page).getByRole('button')
    await expect(rows.nth(0)).toContainText('Ready to start')
    await expect(rows.nth(0)).toContainText('Next stop')
    for (let i = 1; i < 6; i++) await expect(rows.nth(i)).toContainText('Locked')
    // The illustrated map draws the five legs, all still ahead (dashed), with a key.
    await expect(route(page).locator('[data-leg]')).toHaveCount(5)
    await expect(route(page).locator('[data-walked="false"]')).toHaveCount(5)
    await expect(route(page).locator('[data-walked="false"] path').first()).toHaveAttribute('stroke-dasharray', /\d/)
    await expect(page.locator('.th-route-key')).toContainText('Route walked')
    await expect(page.locator('.th-route-key')).toContainText('Route ahead')
  })

  test('a locked pin can be focused and selected; its panel says why and still opens the same lab', async ({ page }) => {
    await openHub(page)
    await pin(page, 'materials-workshop').focus()
    await expect(pin(page, 'materials-workshop')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(pin(page, 'materials-workshop')).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedCard(page)).toHaveAttribute('data-route-state', 'locked')
    await expect(selectedCard(page)).toContainText('Stop 2 of 6')
    await expect(selectedCard(page)).toContainText('Locked')
    await expect(selectedCard(page)).toContainText('Finish stop 1, Harbour waterfront, first.')
    const anyway = selectedCard(page).getByRole('link', { name: 'Start investigation anyway' })
    await expect(anyway).toHaveAttribute('href', '#/experiment/mr-copper-miss-sulfate?from=town')
    // The main action goes to the stop before, keeping keyboard focus on that stop's action.
    await selectedCard(page).getByRole('button', { name: 'Go to stop 1' }).click()
    await expect(pin(page, 'harbour')).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation' })).toBeFocused()
    await expectNoAxeViolations(page, 'hub, back at stop 1')
    // Back to the locked stop: its direct link opens the canonical attempt.
    await pin(page, 'materials-workshop').click()
    await expectNoAxeViolations(page, 'hub, locked stop selected')
    await selectedCard(page).getByRole('link', { name: 'Start investigation anyway' }).click()
    await expect(page.getByRole('heading', { name: /Experiment 2/ })).toBeVisible()
    await expect.poll(() => new URL(page.url()).hash).toBe('#/experiment/mr-copper-miss-sulfate?from=town')
  })

  test('a stop already in progress is never shown locked', async ({ page }) => {
    await startLabAttempt(page)
    await openHub(page)
    await expect(pin(page, 'restoration-studio')).toHaveAttribute('data-route-state', 'in-progress')
    await expect(pin(page, 'restoration-studio').locator('[data-glyph="half"]')).toHaveCount(1)
    await expect(pin(page, 'restoration-studio')).toHaveAccessibleName(/Stop 5 of 6, in progress/)
    await expect(pin(page, 'plating-facility')).toHaveAttribute('data-route-state', 'locked')
  })

  test('the Tasks catalogue and the landing page still open every lab, whatever the route says', async ({ page }) => {
    await page.goto('#/tasks')
    for (const [, , experimentId] of PLACES) {
      await expect(page.locator(`.task-row a[href="#/experiment/${experimentId}?from=tasks"]`)).toBeVisible()
    }
    await page.locator('.task-row a[href="#/experiment/silver-pennies?from=tasks"]').click()
    await expect(page.getByRole('heading', { name: 'Experiment 6: Silver Pennies' })).toBeVisible()
    await page.goto('#/')
    for (const [, , experimentId] of PLACES) {
      await expect(page.locator(`a[href="#/experiment/${experimentId}?from=landing"]`).first()).toBeAttached()
    }
    await page.locator('a[href="#/experiment/poly-coat?from=landing"]').first().click()
    await expect(page.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()
  })

  test('completing Experiment 1 in the lab opens stop 2 on the route', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
    test.setTimeout(120_000)
    await openHub(page)
    await selectedCard(page).getByRole('link', { name: 'Start investigation' }).click()
    await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
    await completeExp1(page)
    await page.locator('.mission-exit a').click()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
    await expect(pin(page, 'harbour')).toHaveAccessibleName(/Stop 1 of 6, mastered/)
    await expect(pin(page, 'materials-workshop')).toHaveAttribute('data-route-state', 'available')
    await expect(pin(page, 'materials-workshop')).toHaveAttribute('data-next', 'true')
    await expect(pin(page, 'shipyard')).toHaveAttribute('data-route-state', 'locked')
    // The game's protection plan is Exp1's town decision, so it reads Mastered; its rewards show under the rank.
    await expect(page.getByTestId('hub-game-total')).toHaveText('Game points: 550 · Stars: 3 of 18')
    await pin(page, 'materials-workshop').click()
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation', exact: true })).toHaveAttribute('href', '#/experiment/mr-copper-miss-sulfate?from=town')
    await expect(page.locator('.th-progress')).toContainText('1 of 6 investigations complete')
  })
})

test.describe('the expedition route for a class learner', () => {
  test.use({ viewport: { width: 1366, height: 768 } })
  const PROFILE = 'student:c-route:ama'

  /** A real class learner saved on this device (as the Notebook's class pack import makes one). */
  async function seedClassLearner(page: Page, experimentIds: string[]) {
    await page.goto('#/explore')
    await expect(pins(page)).toHaveCount(6)
    await page.evaluate(
      ([profileId, ids]) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('rust-coast')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const tx = open.result.transaction(['profiles', 'classes'], 'readwrite')
            tx.objectStore('profiles').put({ id: profileId, nickname: 'ama', classId: 'c-route', createdAt: 1, schemaVersion: 4 })
            tx.objectStore('classes').put({ id: 'c-route', name: 'Route class', nicknames: ['ama'], experimentIds: ids, hintsEnabled: true, createdAt: 1, schemaVersion: 4 })
            tx.oncomplete = () => resolve()
            tx.onerror = () => reject(tx.error)
          }
        }),
      [PROFILE, experimentIds] as const,
    )
  }

  test("the town follows the class learner, and the teacher's assigned labs are open", async ({ page }) => {
    await seedClassLearner(page, ['poly-coat', 'silver-pennies'])
    await page.goto(`#/explore?profile=${encodeURIComponent(PROFILE)}`)
    await expect(pins(page)).toHaveCount(6)
    await expect(pin(page, 'market')).toHaveAttribute('data-route-state', 'available')
    await expect(pin(page, 'plating-facility')).toHaveAttribute('data-route-state', 'available')
    await expect(pin(page, 'materials-workshop')).toHaveAttribute('data-route-state', 'locked')
    // Its links stay in the class learner's own attempt, and the shell stays with them.
    await pin(page, 'market').click()
    await expect(selectedCard(page).getByRole('link', { name: 'Start investigation' })).toHaveAttribute(
      'href',
      `#/experiment/poly-coat?profile=${encodeURIComponent(PROFILE)}&from=town`,
    )
    await expect(page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Explore' })).toHaveAttribute(
      'href',
      `#/explore?profile=${encodeURIComponent(PROFILE)}`,
    )
    await expect.poll(() => new URL(page.url()).hash).toBe(`#/explore?profile=${encodeURIComponent(PROFILE)}`)
    // "See all tasks" stays with the class learner, never another learner's Tasks.
    await expect(list(page).getByRole('link', { name: 'See all tasks' })).toHaveAttribute('href', `#/tasks?profile=${encodeURIComponent(PROFILE)}`)
    await list(page).getByRole('link', { name: 'See all tasks' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Explore' })).toHaveAttribute(
      'href',
      `#/explore?profile=${encodeURIComponent(PROFILE)}`,
    )
    // The independent learner's town is unchanged.
    await page.goto('#/explore')
    await expect(pin(page, 'market')).toHaveAttribute('data-route-state', 'locked')
    await expect(list(page).getByRole('link', { name: 'See all tasks' })).toHaveAttribute('href', '#/tasks')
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

  test('progress counts the six official investigations', async ({ page }) => {
    await page.goto('#/explore')
    await expect(count(page)).toHaveText('0 of 6 investigations complete')
    await expect(count(page).locator('.shell-pip')).toHaveCount(6)
    await expect(count(page).locator('.shell-pip-done')).toHaveCount(0)
    await expect(bar(page).getByRole('link', { name: 'Rust Coast' })).toHaveAttribute('href', '#/')
  })

  test('the shell shows Explore, Tasks, Field Scan and Notebook, with Your data and sound secondary', async ({ page }) => {
    await page.goto('#/explore')
    const nav = bar(page).getByRole('navigation', { name: 'Student pages' })
    await expect(nav.getByRole('link')).toHaveText(['Explore', 'Tasks', 'Field Scan', 'Notebook'])
    await expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('href', '#/explore')
    await expect(nav.getByRole('link', { name: 'Explore' })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '#/tasks')
    await expect(nav.getByRole('link', { name: 'Notebook' })).toHaveAttribute('href', '#/student')
    // A15: Field Scan exists (manual flow), so its tab is a real place.
    await expect(nav.getByRole('link', { name: 'Field Scan' })).toHaveAttribute('href', '#/field-scan')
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
    await expect(nav.getByRole('link', { name: 'Field Scan' })).toBeFocused()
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
    for (const name of ['Explore', 'Tasks', 'Field Scan', 'Notebook']) {
      const link = (await nav.getByRole('link', { name }).boundingBox())!
      expect(link.height, `${name} target`).toBeGreaterThanOrEqual(44)
    }
    // The page reserves room for the bar, so the last row scrolls clear of it.
    // The rows load after first paint; scroll again until the layout settles
    // (Firefox measured once before the list had grown).
    await expect(page.locator('.task-list').first().locator('.task-row')).toHaveCount(6)
    await expect
      .poll(async () => {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const last = (await page.locator('.task-row').last().boundingBox())!
        return last.y + last.height <= box.y
      })
      .toBe(true)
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

