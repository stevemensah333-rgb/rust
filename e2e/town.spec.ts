import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { ORIENTATION_DISMISSED_KEY } from '../src/app/town/firstVisit.ts'
import { expect, seedProgress, test } from './helpers.ts'

for (const [id, name] of [['bridge', 'The bridge'], ['pipeline', 'The pipeline']]) {
  test(`the ${id} route says the mission is being built, with a way back`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This mission is being built. Check back soon.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/explore')
  })
}

for (const [id, name] of [['pier', 'The pier'], ['market', 'The market']]) {
  test(`the ${id} route says it opens later`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This place opens later in the game.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/explore')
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

// ---- The town (Task 8) ----

// Mirrors src/content/town.ts (Story and Game values), as the other specs mirror the words.
const UNSOLVED: Record<string, string> = { shipyard: '0.90', bridge: '0.86', pipeline: '0.92', pier: '0.95', market: '0.82' }
const AMBIENT = { canoe: 3, walker: 4, gull: 2 }
const WORLD_W = 1600
const REGION = 'The town. Drag or use the arrow keys to look around.'
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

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

const region = (page: Page) => page.getByRole('region', { name: REGION })
const hotspot = (page: Page, id: string) => page.locator(`[data-structure="${id}"]`)
const panX = async (page: Page) => Number(await page.locator('[data-pan-x]').getAttribute('data-pan-x'))
const panY = async (page: Page) => Number(await page.locator('[data-pan-y]').getAttribute('data-pan-y'))
const viewportWidth = (page: Page) => region(page).evaluate((el) => el.clientWidth)
const status = (page: Page) => page.locator('main p[role="status"]')

// Mirrors the town's projection (src/ui/town/project.ts): where the first view is centred and the shipyard's tile.
const COS30 = Math.cos(Math.PI / 6)
const tileToWorld = (tx: number, ty: number) => ({ x: 800 + (tx - ty) * 64 * COS30, y: 60 + (tx + ty) * 64 * 0.5 })
const START = tileToWorld(5.5, 6)
const SHIPYARD_TILE = tileToWorld(2, 8)

/** The pan that centres a world point in the current viewport, clamped to the world (src/town/pan.ts centerOn). */
async function centredOn(page: Page, p: { x: number; y: number }) {
  const { w, h } = await region(page).evaluate((el) => ({ w: el.clientWidth, h: el.clientHeight }))
  const clamp = (v: number, world: number, view: number) => (view >= world ? (world - view) / 2 : Math.min(world - view, Math.max(0, v)))
  return { x: clamp(p.x - w / 2, WORLD_W, w), y: clamp(p.y - h / 2, 900, h) }
}

/**
 * Records, from the first paint, every pan and shipyard rust level the page shows (with the address at that
 * moment), and every text the status line shows. Read them with `recorded(page)`.
 */
async function recordTown(page: Page) {
  await page.addInitScript(() => {
    const rec = { pans: [] as { x: number; y: number }[], levels: [] as { level: number; hash: string }[], said: [] as string[] }
    ;(window as unknown as { townRec: typeof rec }).townRec = rec
    const record = () => {
      const pan = document.querySelector('[data-pan-x]')
      if (pan) {
        const p = { x: Number(pan.getAttribute('data-pan-x')), y: Number(pan.getAttribute('data-pan-y')) }
        const last = rec.pans[rec.pans.length - 1]
        if (!last || last.x !== p.x || last.y !== p.y) rec.pans.push(p)
      }
      const v = document.querySelector('[data-structure="shipyard"]')?.getAttribute('data-level')
      if (v && rec.levels[rec.levels.length - 1]?.level !== Number(v)) rec.levels.push({ level: Number(v), hash: location.hash })
      const st = document.querySelector('main p[role="status"]')
      if (st && (rec.said.length === 0 || rec.said[rec.said.length - 1] !== st.textContent)) rec.said.push(st.textContent ?? '')
    }
    new MutationObserver(record).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-pan-x', 'data-pan-y', 'data-level'] })
  })
}

type Recorded = { pans: { x: number; y: number }[]; levels: { level: number; hash: string }[]; said: string[] }
const recorded = (page: Page) => page.evaluate(() => (window as unknown as { townRec: Recorded }).townRec)

/** Opens a hash as a fresh page load (a hash-only goto would not reload the app). */
async function openAt(page: Page, hash: string) {
  await page.goto('about:blank')
  await page.goto(hash)
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
}

/** A screen point that really lands on the structure (its box has gaps), nearest its middle. */
async function pointOn(page: Page, id: string): Promise<{ x: number; y: number }> {
  await expect(hotspot(page, id)).toBeVisible()
  const p = await page.evaluate((sid) => {
    const el = document.querySelector(`[data-structure="${sid}"]`)!
    const r = el.getBoundingClientRect()
    const cx = r.x + r.width / 2
    const cy = r.y + r.height / 2
    const hits: { x: number; y: number; d: number }[] = []
    for (let x = r.x + 2; x < r.right; x += 6) {
      for (let y = r.y + 2; y < r.bottom; y += 6) {
        const at = document.elementFromPoint(x, y)
        if (at && at.closest(`[data-structure="${sid}"]`)) hits.push({ x, y, d: Math.hypot(x - cx, y - cy) })
      }
    }
    hits.sort((a, b) => a.d - b.d)
    return hits[0] ?? null
  }, id)
  expect(p, `a point on the ${id}`).not.toBeNull()
  return p!
}

async function dragBy(page: Page, from: { x: number; y: number }, dx: number, dy: number, back = false) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 10 })
  if (back) await page.mouse.move(from.x, from.y, { steps: 10 })
  await page.mouse.up()
}

/** A point in the viewport's top-left corner, away from every structure and edge arrow. */
async function emptyPoint(page: Page) {
  const box = (await region(page).boundingBox())!
  return { x: box.x + 30, y: box.y + 30 }
}

/**
 * Drags the scene left by `dx` px in total. The window is narrower than 2000 px, so a long drag
 * is several strokes, each from the top-right corner towards the top-left (pointer moves
 * outside the window are not delivered).
 */
async function dragLeftFar(page: Page, dx: number) {
  const box = (await region(page).boundingBox())!
  const stroke = box.width - 80
  for (let left = dx; left > 0; left -= stroke) {
    await dragBy(page, { x: box.x + box.width - 30, y: box.y + 30 }, -Math.min(stroke, left), 0)
  }
}

/** A coming-soon button is aria-disabled (it opens nothing), so Playwright's click() would wait forever: tap its middle. */
async function tap(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  await target.scrollIntoViewIfNeeded()
  const b = (await target.boundingBox())!
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
}

/** Presses an edge arrow from the keyboard (they only show near their edge, on focus, or on touch screens). */
async function pressArrow(page: Page, name: string) {
  await page.getByRole('button', { name }).focus()
  await page.keyboard.press('Enter')
}

/** True when the focused element shows a ring: a CSS outline or box shadow, or a hotspot's drawn SVG ring. */
async function focusRingShows(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return false
    const cs = getComputedStyle(el)
    if ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none') return true
    const ring = el.querySelector('.town-ring-ink polygon')
    return ring !== null && getComputedStyle(ring).stroke !== 'none' && parseFloat(getComputedStyle(ring).strokeWidth) > 0
  })
}

const isFocused = (l: Locator) => l.evaluate((el) => el === document.activeElement, undefined, { timeout: 2000 }).catch(() => false)

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 40 && !(await isFocused(target)); i++) await page.keyboard.press('Tab')
  await expect(target, 'reachable with Tab').toBeFocused()
}

async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `axe violations at ${where}`).toEqual([])
}

const orientation = (page: Page) => page.getByRole('region', { name: 'Welcome to Rust Coast' })

test.describe('first-visit orientation', () => {
  test('[first-visit-orientation] guides a fresh visitor without hiding the town or teacher menu', async ({ page }) => {
    await page.goto('#/explore')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expect(region(page)).toBeVisible()
    const cue = orientation(page)
    await expect(cue).toBeVisible()
    await expect(cue.getByRole('heading', { level: 2, name: 'Welcome to Rust Coast' })).toBeVisible()
    await expect(cue).toContainText('I’m Engineer Ama. Help protect this town: investigate its rusty places, then choose a repair.')
    await expect(cue.getByRole('link', { name: 'Start at the shipyard' })).toBeVisible()
    await expect(cue.getByRole('button', { name: 'Explore on my own' })).toBeVisible()
    expect(await cue.getAttribute('aria-modal')).toBeNull()
    for (const name of [/^Shipyard\. /, /^Bridge\. /, /^Pipeline\. /]) await expect(region(page).getByRole('link', { name })).toBeVisible()

    const card = (await cue.boundingBox())!
    const sign = (await hotspot(page, 'shipyard').locator('.town-sign').boundingBox())!
    const overlapsShipyardSign = card.x < sign.x + sign.width && card.x + card.width > sign.x && card.y < sign.y + sign.height && card.y + card.height > sign.y
    expect(overlapsShipyardSign, 'Ama’s orientation leaves the first mission sign visible').toBe(false)
    await expectNoAxeViolations(page, 'first-visit orientation open')

    const menu = bar(page).getByRole('button', { name: 'Menu' })
    await menu.click()
    await expect(bar(page).getByRole('link', { name: 'Teacher' })).toBeVisible()
  })

  test('[first-visit-orientation] choosing Explore on my own dismisses and remembers the choice', async ({ page }) => {
    await page.goto('#/explore')
    const cue = orientation(page)
    await expect(cue).toBeVisible()
    await cue.getByRole('button', { name: 'Explore on my own' }).click()
    await expect(cue).toHaveCount(0)
    await expect(region(page)).toBeVisible()
    await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
    await expect(mentorLine(page)).toBeVisible()
    expect(await page.evaluate((key) => localStorage.getItem(key), ORIENTATION_DISMISSED_KEY)).toBe('1')

    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    await expect(orientation(page)).toHaveCount(0)
    await expect(region(page)).toBeVisible()
    await expect(mentorLine(page)).toBeVisible()
  })

  test('[first-visit-orientation] Start at the shipyard opens the mission and keeps returning town clear', async ({ page }) => {
    await page.goto('#/explore')
    const cue = orientation(page)
    await expect(cue).toBeVisible()
    const start = cue.getByRole('link', { name: 'Start at the shipyard' })
    await tabTo(page, start)
    expect(await focusRingShows(page)).toBe(true)
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
    await expect(orientation(page)).toHaveCount(0)
    await page.getByRole('link', { name: 'Back to the town' }).click()
    await expect(page).toHaveURL(/#\/explore$/)
    await expect(orientation(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeFocused()
  })

  test('[first-visit-orientation] direct mission deep links are not delayed or covered', async ({ page }) => {
    await page.goto('#/mission/shipyard')
    await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Welcome to Rust Coast' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Back to the town' })).toBeVisible()
  })

  test('[first-visit-orientation] is keyboard-accessible and does not trap focus', async ({ page }) => {
    await page.goto('#/explore')
    const cue = orientation(page)
    const start = cue.getByRole('link', { name: 'Start at the shipyard' })
    const explore = cue.getByRole('button', { name: 'Explore on my own' })
    await tabTo(page, start)
    expect(await focusRingShows(page)).toBe(true)
    await page.keyboard.press('Tab')
    await expect(explore).toBeFocused()
    expect(await focusRingShows(page)).toBe(true)
    await page.keyboard.press('Space')
    await expect(cue).toHaveCount(0)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement !== null && document.activeElement !== document.body)).toBe(true)
  })

  test('[first-visit-orientation] falls back to session storage when local storage is blocked', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new Error('blocked') } })
    })
    await page.goto('#/explore')
    const cue = orientation(page)
    await expect(cue).toBeVisible()
    await cue.getByRole('button', { name: 'Explore on my own' }).click()
    await expect(cue).toHaveCount(0)
    expect(await page.evaluate((key) => sessionStorage.getItem(key), ORIENTATION_DISMISSED_KEY)).toBe('1')

    await page.reload()
    await expect(orientation(page)).toHaveCount(0)
    await expect(region(page)).toBeVisible()
  })

  test('[first-visit-orientation] remains usable when both preference stores are blocked', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new Error('blocked') } })
      Object.defineProperty(window, 'sessionStorage', { configurable: true, get: () => { throw new Error('blocked') } })
    })
    await page.goto('#/explore')
    const cue = orientation(page)
    await expect(cue).toBeVisible()
    await cue.getByRole('button', { name: 'Explore on my own' }).click()
    await expect(cue).toHaveCount(0)
    await expect(region(page)).toBeVisible()
    await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

    test('[first-visit-orientation] stays in the phone flow and its actions are touch-sized', async ({ page }) => {
      await page.goto('#/explore')
      const cue = orientation(page)
      await expect(cue).toBeVisible()
      await expect(region(page)).toHaveCount(0)
      await expectNoAxeViolations(page, 'first-visit orientation on a phone')
      const cueBox = (await cue.boundingBox())!
      const cardsBox = (await page.locator('[data-card]').first().boundingBox())!
      expect(cueBox.y + cueBox.height).toBeLessThanOrEqual(cardsBox.y)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
      const explore = cue.getByRole('button', { name: 'Explore on my own' })
      const actionBox = (await explore.boundingBox())!
      expect(actionBox.width).toBeGreaterThanOrEqual(44)
      expect(actionBox.height).toBeGreaterThanOrEqual(44)
      await page.touchscreen.tap(actionBox.x + actionBox.width / 2, actionBox.y + actionBox.height / 2)
      await expect(cue).toHaveCount(0)
      await expect(page.locator('[data-card]')).toHaveCount(5)
    })
  })

  test.describe('with reduced motion', () => {
    test.use({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })

    test('[first-visit-orientation] has no motion-dependent content or running animation', async ({ page }) => {
      await page.goto('#/explore')
      const cue = orientation(page)
      await expect(cue).toBeVisible()
      const animations = await page.evaluate(() =>
        document.getAnimations().filter((animation) => {
          const target = (animation.effect as KeyframeEffect | null)?.target
          return animation.playState === 'running' && target instanceof Element && target.closest('.town-mentor-orientation') !== null
        }).length,
      )
      expect(animations).toBe(0)
    })
  })
})

test.describe('the town at 1366×768', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('explore opens on the town with five places: three links and two coming-soon buttons', async ({ page }) => {
    await page.goto('#/explore')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    const town = region(page)
    await expect(town).toBeVisible()
    for (const name of [/^Shipyard\. /, /^Bridge\. /, /^Pipeline\. /]) await expect(town.getByRole('link', { name })).toBeVisible()
    for (const name of ['Pier. Coming soon', 'Market. Coming soon']) await expect(town.getByRole('button', { name })).toBeVisible()
    // The Places list repeats them simply, for keyboard and screen-reader users.
    const places = page.getByRole('list', { name: 'Places' })
    await expect(places.getByRole('link')).toHaveCount(3)
    await expect(places.getByRole('button')).toHaveCount(2)
  })

  test('the town fits 1366×768 with no page scrollbars', async ({ page }) => {
    await page.goto('#/explore')
    await expect(region(page)).toBeVisible()
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1366)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(768)
    const view = (await region(page).boundingBox())!
    // All five places, signboards included, show without panning.
    for (const id of Object.keys(UNSOLVED)) {
      const b = (await hotspot(page, id).boundingBox())!
      expect(b.x, id).toBeGreaterThanOrEqual(view.x)
      expect(b.y, id).toBeGreaterThanOrEqual(view.y)
      expect(b.x + b.width, id).toBeLessThanOrEqual(view.x + view.width)
      expect(b.y + b.height, id).toBeLessThanOrEqual(view.y + view.height)
    }
  })

  test('tapping a coming-soon place says so and goes nowhere', async ({ page }) => {
    await page.goto('#/explore')
    await expect(status(page)).toHaveText('')
    const p = await pointOn(page, 'pier')
    const before = { x: await panX(page), y: await panY(page) }
    await page.mouse.click(p.x, p.y)
    await expect(status(page)).toHaveText('The pier is coming soon.')
    expect(new URL(page.url()).hash).toBe('#/explore')
    // The pier is already on screen: a tap must not glide the view (only keyboard focus does).
    await page.waitForTimeout(800)
    expect({ x: await panX(page), y: await panY(page) }).toEqual(before)
  })

  test('tapping the same coming-soon place twice says it twice', async ({ page }) => {
    await recordTown(page)
    await page.goto('#/explore')
    const p = await pointOn(page, 'pier')
    await page.mouse.click(p.x, p.y)
    await expect(status(page)).toHaveText('The pier is coming soon.')
    await page.mouse.click(p.x, p.y)
    // The line is cleared and filled again, so a screen reader hears it again.
    await expect.poll(async () => (await recorded(page)).said.filter((t) => t !== '')).toHaveLength(2)
    expect((await recorded(page)).said).toEqual(['', 'The pier is coming soon.', '', 'The pier is coming soon.'])
  })

  test('a held Enter on a coming-soon place acts once; Space acts when it is let go', async ({ page }) => {
    await recordTown(page)
    await page.goto('#/explore')
    const market = region(page).getByRole('button', { name: 'Market. Coming soon' })
    await market.focus()
    await page.keyboard.down('Enter')
    // The key repeats while held (a frame or two apart, so each repeat could speak again).
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(100)
      await page.keyboard.down('Enter')
    }
    await page.keyboard.up('Enter')
    await expect(status(page)).toHaveText('The market is coming soon.')
    await page.waitForTimeout(300)
    expect((await recorded(page)).said.filter((t) => t !== ''), 'a held Enter speaks once').toHaveLength(1)

    const pier = region(page).getByRole('button', { name: 'Pier. Coming soon' })
    await pier.focus()
    const scrollBefore = await page.evaluate(() => window.scrollY)
    await page.keyboard.down(' ')
    await page.waitForTimeout(300)
    await expect(status(page)).toHaveText('The market is coming soon.')
    await page.keyboard.up(' ')
    await expect(status(page)).toHaveText('The pier is coming soon.')
    expect(await page.evaluate(() => window.scrollY), 'Space does not scroll the page').toBe(scrollBefore)
  })

  test('coming soon answers Enter and Space and never navigates', async ({ page }) => {
    await page.goto('#/explore')
    const market = region(page).getByRole('button', { name: 'Market. Coming soon' })
    await market.focus()
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('The market is coming soon.')
    const pier = region(page).getByRole('button', { name: 'Pier. Coming soon' })
    await pier.focus()
    await page.keyboard.press('Space')
    await expect(status(page)).toHaveText('The pier is coming soon.')
    // The Places list's buttons say the same (the list is for screen readers; it shows while it has focus).
    const listed = page.getByRole('list', { name: 'Places' }).getByRole('button', { name: 'Market. Coming soon' })
    await listed.focus()
    await expect(listed).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('The market is coming soon.')
    expect(new URL(page.url()).hash).toBe('#/explore')
  })

  test('drag pans gently and stops at the edge', async ({ page }) => {
    await page.goto('#/explore')
    // One finger pans the town; two fingers are left to the browser to zoom.
    await expect(region(page)).toHaveCSS('touch-action', 'pinch-zoom')
    const start = await panX(page)
    await dragLeftFar(page, 200)
    await expect.poll(() => panX(page)).toBeGreaterThan(start)
    await dragLeftFar(page, 2000)
    const max = WORLD_W - (await viewportWidth(page))
    await expect.poll(() => panX(page)).toBe(max)
    const box = (await region(page).boundingBox())!
    await dragBy(page, await emptyPoint(page), box.width - 80, 0)
    await dragBy(page, await emptyPoint(page), box.width - 80, 0)
    await expect.poll(() => panX(page)).toBe(0)
  })

  test('a second finger stops the drag, so a pinch zooms the page instead of panning the town', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const x0 = await panX(page)
    const moved = await region(page).evaluate(async (el) => {
      const r = el.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + 40
      const ev = (type: string, id: number, primary: boolean, dx: number) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: id, pointerType: 'touch', isPrimary: primary, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y })
      const pan = () => Number(el.querySelector('[data-pan-x]')!.getAttribute('data-pan-x'))
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const start = pan()
      el.dispatchEvent(ev('pointerdown', 11, true, 0))
      for (const dx of [-10, -20, -30]) el.dispatchEvent(ev('pointermove', 11, true, dx))
      // React renders a pointermove's update soon, but on a busy page not always by the next frame: wait for it.
      for (let i = 0; i < 30 && pan() === start; i++) await frame()
      const afterOne = pan()
      el.dispatchEvent(ev('pointerdown', 12, false, 200)) // a second finger
      // A pinch: the fingers move apart.
      for (const dx of [60, 90, 120]) {
        el.dispatchEvent(ev('pointermove', 11, true, -dx))
        el.dispatchEvent(ev('pointermove', 12, false, 200 + dx))
      }
      // Give any (wrong) pan the same chance to show.
      for (let i = 0; i < 10; i++) await frame()
      const afterTwo = pan()
      el.dispatchEvent(ev('pointerup', 12, false, 200))
      el.dispatchEvent(ev('pointerup', 11, true, -120))
      return { afterOne, afterTwo }
    })
    expect(moved.afterOne, 'one finger pans').toBe(x0 + 30)
    expect(moved.afterTwo, 'two fingers do not').toBe(moved.afterOne)
    // A one-finger drag still pans afterwards.
    await dragBy(page, await emptyPoint(page), 40, 0)
    await expect.poll(() => panX(page)).toBe(moved.afterOne - 40)
  })

  test('a short drag that ends on the shipyard still opens it; a long drag does not', async ({ page }) => {
    await page.goto('#/explore')
    const p = await pointOn(page, 'shipyard')
    // Long: the world follows the pointer, so a 60 px drag from the shipyard still ends on it.
    // It pans and opens nothing.
    const x0 = await panX(page)
    await dragBy(page, p, 60, 0)
    await expect.poll(() => panX(page)).toBe(x0 - 60)
    const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-structure]')?.getAttribute('data-structure'), {
      x: p.x + 60,
      y: p.y,
    })
    expect(under, 'the drag ended over the shipyard').toBe('shipyard')
    await page.waitForTimeout(300)
    expect(new URL(page.url()).hash).toBe('#/explore')

    // Chromium sends a captured drag's click to the viewport, not the link, so the guard is proven
    // separately: a browser that sends the end-of-drag click to the place itself (no capture) must
    // still open nothing. The whole gesture runs in one task, before the drag flag's timer clears it.
    const opened = await page.evaluate(() => {
      const link = document.querySelector('[data-structure="shipyard"]')!
      const r = link.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      const ev = (type: string, dx: number) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y })
      link.dispatchEvent(ev('pointerdown', 0))
      for (const dx of [10, 20, 30, 40]) link.dispatchEvent(ev('pointermove', dx))
      link.dispatchEvent(ev('pointerup', 40))
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, clientX: x + 40, clientY: y })
      return link.dispatchEvent(click) // false when the click was cancelled
    })
    expect(opened, 'the end-of-drag click on the shipyard is cancelled').toBe(false)
    await page.waitForTimeout(300)
    expect(new URL(page.url()).hash).toBe('#/explore')

    // Short: under 6 px. That is a tap.
    const q = await pointOn(page, 'shipyard')
    await dragBy(page, q, 3, 0)
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  })

  test('after a long drag, Enter on the shipyard still opens it', async ({ page }) => {
    await page.goto('#/explore')
    const box = (await region(page).boundingBox())!
    await dragBy(page, { x: box.x + box.width - 30, y: box.y + box.height - 30 }, -300, -100)
    await region(page).getByRole('link', { name: /^Shipyard\. / }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)

    // The hard case: Enter arrives while the drag flag is still set (a busy page can delay the timer
    // that clears it), in a browser whose keyboard click says detail 1. All in one task, so the timer
    // can't help: only the keydown that ends the drag lets the click through.
    await page.goto('about:blank')
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const opened = await page.evaluate(() => {
      const link = document.querySelector('[data-structure="shipyard"]')!
      const r = link.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      const ev = (type: string, dx: number) =>
        new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y })
      link.dispatchEvent(ev('pointerdown', 0))
      for (const dx of [10, 20, 30, 40]) link.dispatchEvent(ev('pointermove', dx))
      link.dispatchEvent(ev('pointerup', 40))
      link.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, composed: true, key: 'Enter', code: 'Enter' }))
      return link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }))
    })
    expect(opened, 'the click after Enter is not cancelled').toBe(true)
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  })

  test('arrow keys and the edge arrows pan; Tab to an off-screen place pans to show it', async ({ page }) => {
    await page.goto('#/explore')
    await region(page).focus()
    const x0 = await panX(page)
    await page.keyboard.press('ArrowLeft')
    await expect.poll(() => panX(page)).toBeLessThan(x0)
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => panX(page)).toBe(x0)
    // A modified arrow is left to the browser.
    await page.keyboard.press('Alt+ArrowLeft')
    await page.waitForTimeout(100)
    expect(await panX(page)).toBe(x0)
    await pressArrow(page, 'Look right')
    await expect.poll(() => panX(page)).toBe(x0 + 80)
    // Look down must really move the view, so start where there is room below.
    const yMax = await region(page).evaluate((el) => 900 - el.clientHeight)
    if ((await panY(page)) >= yMax) {
      await pressArrow(page, 'Look up')
      await expect.poll(() => panY(page)).toBeLessThan(yMax)
    }
    const y0 = await panY(page)
    await pressArrow(page, 'Look down')
    await expect.poll(() => panY(page)).toBeGreaterThan(y0)
    // Back to the top-left corner, where the pipeline is out of sight.
    for (let i = 0; i < 6; i++) await pressArrow(page, 'Look left')
    for (let i = 0; i < 6; i++) await pressArrow(page, 'Look up')
    await expect.poll(() => panX(page)).toBe(0)
    await expect.poll(() => panY(page)).toBe(0)
    // At 1366 px Firefox's pipeline bounds can fit by a few pixels, unlike Chromium. Keep the
    // full-town layout but narrow the viewport so this focus-pan assertion starts truly off-screen.
    await page.setViewportSize({ width: 900, height: 768 })
    await expect.poll(() => panX(page)).toBe(0)
    await expect.poll(() => panY(page)).toBe(0)
    const view = (await region(page).boundingBox())!
    const pipe = hotspot(page, 'pipeline')
    const before = (await pipe.boundingBox())!
    expect(before.y + before.height > view.y + view.height || before.x + before.width > view.x + view.width, 'the pipeline starts off-screen').toBe(true)
    await region(page).focus()
    await tabTo(page, pipe)
    await expect
      .poll(async () => {
        const b = (await pipe.boundingBox())!
        const cx = b.x + b.width / 2
        const cy = b.y + b.height / 2
        return cx > view.x && cx < view.x + view.width && cy > view.y && cy < view.y + view.height
      })
      .toBe(true)
  })

  test('rust follows saved progress', async ({ page }) => {
    await page.goto('#/explore')
    for (const [id, level] of Object.entries(UNSOLVED)) await expect(hotspot(page, id)).toHaveAttribute('data-level', level)
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(hotspot(page, 'bridge')).toHaveAttribute('data-level', UNSOLVED.bridge!)
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('aria-label', /Solved, 2 of 3 stars/)
  })

  test('rust only on steel', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const stray = await page.evaluate(() =>
      [...document.querySelectorAll('main [fill^="var(--rust-"]')].filter((el) => !el.closest('[data-steel]')).length,
    )
    expect(await page.locator('main [fill^="var(--rust-"]').count()).toBeGreaterThan(0)
    expect(stray, 'rust colours outside steel').toBe(0)
  })

  test('with storage blocked the town still draws every place, unsolved', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => {
      Object.defineProperty(window.IDBFactory.prototype, 'open', {
        value: () => {
          throw new Error('blocked')
        },
      })
    })
    await page.goto('#/explore')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    for (const [id, level] of Object.entries(UNSOLVED)) await expect(hotspot(page, id)).toHaveAttribute('data-level', level)
    expect(errors).toEqual([])
  })

  test('back from a solved shipyard: the view glides to the shipyard and the rust peels away, once', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    await recordTown(page)
    await page.goto('about:blank')
    await page.goto('#/explore?restored=shipyard')
    const ship = hotspot(page, 'shipyard')
    await expect.poll(async () => Number(await ship.getAttribute('data-level'))).toBeGreaterThan(0)
    await expect(ship).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')

    // The glide: it starts on the first view and ends centred on the shipyard (as far as the world's edge allows),
    // passing through frames in between.
    const rec = await recorded(page)
    const from = await centredOn(page, START)
    const to = await centredOn(page, SHIPYARD_TILE)
    expect(Math.hypot(to.x - from.x, to.y - from.y), 'the shipyard is away from the first view').toBeGreaterThan(40)
    // The glide is planned before the town's height has settled after first paint. In Firefox a late
    // viewport-height adjustment can shift its vertical center by half that layout delta.
    expect(Math.abs(rec.pans[0]!.x - from.x), 'the glide starts at the first view').toBeLessThan(10)
    expect(Math.abs(rec.pans[0]!.y - from.y), 'the glide starts at the first view').toBeLessThan(16)
    expect(Math.abs(rec.pans.at(-1)!.x - to.x), 'the glide ends centred on the shipyard').toBeLessThan(10)
    expect(Math.abs(rec.pans.at(-1)!.y - to.y), 'the glide ends centred on the shipyard').toBeLessThan(16)
    expect(rec.pans.length, 'the view glides, not jumps').toBeGreaterThan(3)
    expect({ x: await panX(page), y: await panY(page) }).toEqual(rec.pans.at(-1))

    // The address loses ?restored= as the restore starts, not when it ends, so Back can never replay it.
    const midway = rec.levels.filter((l) => l.level > 0 && l.level < 0.6)
    expect(midway.length, 'frames in the middle of the restore').toBeGreaterThan(0)
    expect(midway.map((l) => l.hash)).toEqual(midway.map(() => '#/explore'))

    // Once played, it stays played: not on a reduced-motion change, nor a trip to the phone view and back.
    const levelsSoFar = rec.levels.length
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(200)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.waitForTimeout(500)
    expect((await recorded(page)).levels.slice(levelsSoFar), 'the rust does not come back').toEqual([])
    await pressArrow(page, 'Look right')
    await expect.poll(() => panX(page)).toBeGreaterThan(to.x)
    const looked = await panX(page)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('[data-card]')).toHaveCount(5)
    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(region(page)).toBeVisible()
    await page.waitForTimeout(800)
    expect(await panX(page), 'no second glide back to the shipyard').toBe(looked)
    expect((await recorded(page)).levels.slice(levelsSoFar)).toEqual([])

    await page.reload()
    await expect(ship).toHaveAttribute('data-level', '0.00')
    await page.waitForTimeout(500)
    await expect(status(page)).toHaveText('')
  })

  test('a restore link for an unsolved or unknown place does nothing', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await openAt(page, '#/explore?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', UNSOLVED.shipyard!)
    // Nothing to restore, so the address is cleaned straight away.
    await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')
    await page.waitForTimeout(1500)
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', UNSOLVED.shipyard!)
    await expect(status(page)).toHaveText('')
    await openAt(page, '#/explore?restored=nope')
    for (const [id, level] of Object.entries(UNSOLVED)) await expect(hotspot(page, id)).toHaveAttribute('data-level', level)
    await page.waitForTimeout(500)
    await expect(status(page)).toHaveText('')
    expect(errors).toEqual([])
  })

  // Firefox gives requestAnimationFrame the frame's start time, which can be earlier than the
  // performance.now() read when the animation began. Imitate that here in every browser.
  test('the glide copes with a frame time earlier than its start', async ({ page }) => {
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame = (cb) => raf((t) => cb(t - 40))
    })
    await seedProgress(page, SOLVED_SHIPYARD)
    await openAt(page, '#/explore?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    const x = await page.locator('[data-pan-x]').getAttribute('data-pan-x')
    expect(Number.isFinite(Number(x)) && x !== null && x !== '').toBe(true)
  })

  test('ambient life is sparse', async ({ page }) => {
    await page.goto('#/explore')
    for (const [kind, n] of Object.entries(AMBIENT)) await expect(page.locator(`[data-ambient="${kind}"]`)).toHaveCount(n)
    // Nothing alive is ever painted in rust colours, and none of it can be touched.
    await expect(page.locator('[data-ambient] [fill^="var(--rust-"]')).toHaveCount(0)
  })

  test('keyboard: every place is reachable by Tab and shows a focus ring', async ({ page }) => {
    await page.goto('#/explore')
    await expect(region(page)).toBeVisible()
    await tabTo(page, region(page))
    expect(await focusRingShows(page), 'the viewport shows a focus ring').toBe(true)
    for (const id of ['shipyard', 'market', 'bridge', 'pier', 'pipeline']) {
      await tabTo(page, hotspot(page, id))
      expect(await focusRingShows(page), `the ${id} shows a focus ring`).toBe(true)
    }
    for (const name of ['Look left', 'Look right', 'Look up', 'Look down']) {
      const arrow = page.getByRole('button', { name })
      await tabTo(page, arrow)
      await expect(arrow, `${name} shows when it has focus`).toHaveCSS('opacity', '1')
      expect(await focusRingShows(page), `${name} shows a focus ring`).toBe(true)
    }
    const places = page.getByRole('list', { name: 'Places' })
    for (const item of await places.locator('a, button').all()) {
      await tabTo(page, item)
      await expect(item, 'the Places list shows while it has focus').toBeInViewport()
      expect(await item.evaluate((el) => el.getBoundingClientRect().width), 'not squeezed to 1 px').toBeGreaterThan(20)
      expect(await focusRingShows(page), 'a place in the list shows a focus ring').toBe(true)
    }
  })

  test('no axe violations on the town at 1366×768, 1024×768, 844×390 and 390×844, and with the coming-soon message showing', async ({ page }) => {
    for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [390, 844]] as const) {
      await page.setViewportSize({ width, height })
      await page.goto('about:blank')
      await page.goto('#/explore')
      await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
      await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
      await expectNoAxeViolations(page, `${width}×${height}`)
    }
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('about:blank')
    await page.goto('#/explore')
    await region(page).getByRole('button', { name: 'Pier. Coming soon' }).focus()
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('The pier is coming soon.')
    await expectNoAxeViolations(page, 'the coming-soon message')
    // The Places list, showing while it has focus, and an edge arrow with focus.
    await page.getByRole('list', { name: 'Places' }).getByRole('link').first().focus()
    await expectNoAxeViolations(page, 'the Places list with focus')
    await page.getByRole('button', { name: 'Look left' }).focus()
    await expectNoAxeViolations(page, 'an edge arrow with focus')
  })
})

test.describe('the town with reduced motion', () => {
  test.use({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })

  test('with reduced motion the restore is immediate and nothing drifts', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    // Record every level the shipyard ever shows, from its first paint: an immediate restore shows only 0.00.
    await page.addInitScript(() => {
      const seen: string[] = []
      ;(window as unknown as { shipyardLevels: string[] }).shipyardLevels = seen
      const record = () => {
        const v = document.querySelector('[data-structure="shipyard"]')?.getAttribute('data-level')
        if (v && seen[seen.length - 1] !== v) seen.push(v)
      }
      new MutationObserver(record).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-level'] })
    })
    await openAt(page, '#/explore?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    expect(await page.evaluate(() => (window as unknown as { shipyardLevels: string[] }).shipyardLevels)).toEqual(['0.00'])
    const running = await page.evaluate(
      () =>
        document.getAnimations().filter((a) => {
          const target = (a.effect as KeyframeEffect | null)?.target
          return a.playState === 'running' && target instanceof Element && target.closest('main') !== null
        }).length,
    )
    expect(running).toBe(0)
  })
})

test.describe('the town on a phone', () => {
  test('phone landscape 844×390 shows the simple view; portrait 390×844 adds the turn-sideways note and still works', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await page.goto('#/explore')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    const cards = page.locator('[data-card]')
    await expect(cards).toHaveCount(5)
    await expect(region(page)).toHaveCount(0)
    await expect(page.locator('[data-ambient]')).toHaveCount(0)
    await expect(page.getByText('Turn your phone sideways to see the town.')).toHaveCount(0)
    await expect(page.locator('[data-card="pier"]')).toContainText('Coming soon')

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByText('Turn your phone sideways to see the town.')).toBeVisible()
    await expect(cards).toHaveCount(5)
    await tap(page, page.getByRole('button', { name: 'Pier. Coming soon' }))
    await expect(status(page)).toHaveText('The pier is coming soon.')
    await page.getByRole('link', { name: /^Shipyard\. / }).click()
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  })

  test('resizing from 1366×768 to 844×390 and back keeps the page working and re-clamps the pan', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('#/explore')
    await expect(region(page)).toBeVisible()
    await dragLeftFar(page, 2000)
    const narrowMax = WORLD_W - (await viewportWidth(page))
    await expect.poll(() => panX(page)).toBe(narrowMax)
    await region(page).focus()

    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('[data-card]')).toHaveCount(5)
    await expect(region(page)).toHaveCount(0)
    expect(await page.evaluate(() => document.activeElement !== null && document.activeElement !== document.body), 'focus stays on the page').toBe(true)

    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(region(page)).toBeVisible()
    const wideMax = WORLD_W - (await viewportWidth(page))
    expect(wideMax).toBeLessThan(narrowMax)
    await expect.poll(() => panX(page)).toBe(wideMax)
    expect(await page.evaluate(() => document.activeElement !== null && document.activeElement !== document.body), 'focus stays on the page').toBe(true)
    // Still works: a pan button pans.
    await pressArrow(page, 'Look left')
    await expect.poll(() => panX(page)).toBeLessThan(wideMax)
    expect(errors).toEqual([])
  })
})

// ---- The game shell: top bar, mentor, edge arrows, sound (town redesign, 16 December 2026) ----

const SIZES = [[1366, 768], [1024, 768], [844, 390], [390, 844]] as const
const bar = (page: Page) => page.locator('header.app-bar')
const count = (page: Page) => bar(page).locator('.app-bar-count')
const mentorLine = (page: Page) => page.locator('.town-mentor-line')
const solved = (missionId: string) => ({ ...SOLVED_SHIPYARD, id: `explore:${missionId}`, missionId })

test.describe('the top bar', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('shows "0 of 3 restored" with no progress and "1 of 3 restored" with a solved shipyard', async ({ page }) => {
    await page.goto('#/explore')
    await expect(count(page)).toHaveText('0 of 3 restored')
    await expect(count(page).locator('.app-bar-pip-done')).toHaveCount(0)
    await expect(bar(page).getByRole('link', { name: 'Rust Coast' })).toHaveAttribute('href', '#/')
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(count(page)).toHaveText('1 of 3 restored')
    await expect(count(page).locator('.app-bar-pip-done')).toHaveCount(1)
    // Done pips are zinc spark: the one bright colour means protection.
    await expect(count(page).locator('.app-bar-pip-done')).toHaveCSS('background-color', 'rgb(63, 224, 197)')
  })

  test('the menu opens with Student, Teacher and Your data; Escape closes it and focus goes back to the button', async ({ page }) => {
    await page.goto('#/explore')
    const button = bar(page).getByRole('button', { name: 'Menu' })
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    const menu = bar(page).getByRole('navigation', { name: 'Pages' })
    await expect(menu.getByRole('link')).toHaveCount(0)
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(menu.getByRole('link')).toHaveText(['Student', 'Teacher', 'Your data'])
    await menu.getByRole('link', { name: 'Teacher' }).focus()
    await page.keyboard.press('Escape')
    await expect(menu.getByRole('link')).toHaveCount(0)
    await expect(button).toBeFocused()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    // A choice goes there and closes the menu; a press outside closes it too.
    await button.click()
    await menu.getByRole('link', { name: 'Your data' }).click()
    await expect(page).toHaveURL(/#\/data$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
    await expect(menu.getByRole('link')).toHaveCount(0)
    await button.click()
    await page.mouse.click(600, 400)
    await expect(menu.getByRole('link')).toHaveCount(0)
  })

  test('Tab out of the open menu closes it; Tab inside it keeps it open', async ({ page }) => {
    await page.goto('#/explore')
    const button = bar(page).getByRole('button', { name: 'Menu' })
    const menu = bar(page).getByRole('navigation', { name: 'Pages' })
    await button.click()
    await expect(menu.getByRole('link')).toHaveCount(3)
    await button.focus()
    await page.keyboard.press('Tab')
    await expect(menu.getByRole('link', { name: 'Student' })).toBeFocused()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(menu.getByRole('link', { name: 'Your data' })).toBeFocused()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Tab')
    await expect(menu.getByRole('link')).toHaveCount(0)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    // Shift+Tab back out past the button closes it too.
    await button.click()
    await button.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(menu.getByRole('link')).toHaveCount(0)
  })

  test('mute toggles, says so with its pressed state, and is remembered after a reload', async ({ page }) => {
    await page.goto('#/explore')
    const mute = bar(page).getByRole('button', { name: 'Mute sound' })
    await expect(mute).toHaveAttribute('aria-pressed', 'false')
    await mute.click()
    await expect(mute).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => localStorage.getItem('rust-coast:muted'))).toBe('1')
    await page.reload()
    await expect(bar(page).getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'true')
    await bar(page).getByRole('button', { name: 'Mute sound' }).press('Enter')
    await expect(bar(page).getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'false')
    await page.reload()
    await expect(bar(page).getByRole('button', { name: 'Mute sound' })).toHaveAttribute('aria-pressed', 'false')
  })

  test('no sound starts before a gesture: the AudioContext is made on the first press, once', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { AudioContext: typeof AudioContext; audioMade: number }
      w.audioMade = 0
      const Real = w.AudioContext
      ;(w as unknown as { madeInEvent: number }).madeInEvent = 0
      w.AudioContext = class extends Real {
        constructor(o?: AudioContextOptions) {
          super(o)
          w.audioMade++
          // window.event is set only while an event is being dispatched: making the context inside the
          // gesture's handler would hold up that input frame.
          if (window.event !== undefined) (w as unknown as { madeInEvent: number }).madeInEvent++
        }
      }
    })
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    // Hovering a place (it would knock) is not a gesture.
    const p = await pointOn(page, 'pier')
    await page.mouse.move(p.x, p.y)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => (window as unknown as { audioMade: number }).audioMade)).toBe(0)
    await page.mouse.click(p.x, p.y)
    await expect.poll(() => page.evaluate(() => (window as unknown as { audioMade: number }).audioMade)).toBe(1)
    await page.mouse.click(p.x, p.y)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => (window as unknown as { audioMade: number }).audioMade)).toBe(1)
    expect(await page.evaluate(() => (window as unknown as { madeInEvent: number }).madeInEvent), 'not made inside the gesture handler').toBe(0)
  })

  test('the old nav list is gone; the bar shows on Student, Teacher, Your data and the being-built page; inside a mission only a link back', async ({ page }) => {
    for (const [hash, heading] of [['#/explore', 'Explore the town'], ['#/student', 'Student'], ['#/teacher', 'Teacher'], ['#/data', 'Your data'], ['#/mission/bridge', 'The bridge']]) {
      await page.goto('about:blank')
      await page.goto(hash)
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
      await expect(bar(page)).toBeVisible()
      await expect(count(page)).toHaveText('0 of 3 restored')
      await expect(page.getByRole('navigation', { name: 'Rust Coast' })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Explore', exact: true })).toHaveCount(0)
    }
    await page.goto('#/mission/shipyard')
    await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
    await expect(bar(page)).toHaveCount(0)
    // With no bar, the mission still has a way out at every step, inside its own landmark.
    await expect(page.getByRole('navigation', { name: 'Leave the mission' }).getByRole('link', { name: 'Back to the town' })).toBeVisible()
    // Contrast is measured on the settled frame, not mid entrance-animation.
    await page.waitForTimeout(600)
    await expectNoAxeViolations(page, 'a mission step')
    await page.getByRole('link', { name: 'Back to the town' }).click()
    await expect(page).toHaveURL(/#\/explore$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeFocused()
    await expect(bar(page)).toBeVisible()
  })

  test('no axe violations with the menu open, at every size', async ({ page }) => {
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await page.goto('about:blank')
      await page.goto('#/explore')
      await expect(count(page)).toBeVisible()
      await bar(page).getByRole('button', { name: 'Menu' }).click()
      await expect(bar(page).getByRole('link', { name: 'Student' })).toBeVisible()
      await expectNoAxeViolations(page, `menu open at ${width}×${height}`)
    }
    for (const hash of ['#/student', '#/teacher', '#/data']) {
      await page.goto(hash)
      await expect(count(page)).toBeVisible()
      await expectNoAxeViolations(page, hash)
    }
  })
})

test.describe('the town as a game screen', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('no page scrollbars at 1366×768, 1024×768, 844×390 and 390×844; the town fills everything under the bar', async ({ page }) => {
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      await page.goto('about:blank')
      await page.goto('#/explore')
      await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
      await expect(mentorLine(page)).toBeVisible()
      const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }))
      expect(size, `${width}×${height}`).toEqual({ w: width, h: height })
      if (Math.min(width, height) >= 500) {
        const b = (await bar(page).boundingBox())!
        const view = (await region(page).boundingBox())!
        expect({ x: view.x, y: view.y, w: view.width, h: view.height }, `${width}×${height}`).toEqual({ x: 0, y: b.height, w: width, h: height - b.height })
      }
    }
  })

  test("Engineer Ama's line follows progress: the shipyard, the bridge, the pipeline, then well done", async ({ page }) => {
    await page.goto('#/explore')
    await expect(mentorLine(page)).toHaveText("The shipyard's boat is rusting through. Start there.")
    await expect(page.locator('.town-mentor').getByRole('img', { name: 'Engineer Ama' })).toBeVisible()
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(mentorLine(page)).toHaveText('The boat is safe. The bridge is next, when its mission is ready.')
    await seedProgress(page, solved('bridge'))
    await page.reload()
    await expect(mentorLine(page)).toHaveText('The boat and the bridge are safe. The pipeline is next, when its mission is ready.')
    await seedProgress(page, solved('pipeline'))
    await page.reload()
    await expect(mentorLine(page)).toHaveText('Every place is restored. Well done.')
    await expect(count(page)).toHaveText('3 of 3 restored')
    // On a phone it sits above the cards.
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('[data-card]')).toHaveCount(5)
    const line = (await mentorLine(page).boundingBox())!
    const card = (await page.locator('[data-card]').first().boundingBox())!
    expect(line.y + line.height).toBeLessThanOrEqual(card.y)
  })

  test('phone cards show the whole drawing: warning signs and rust run-off are never clipped', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    await page.goto('#/explore')
    await expect(page.locator('[data-card]')).toHaveCount(5)
    await expect(page.locator('[data-card="shipyard"] [data-part="warning-sign"]').first()).toBeAttached()
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('[data-card] svg')].flatMap((svg) => {
        // Every part that stands outside the outline, as drawn on screen, lies inside the card's drawing.
        const box = svg.getBoundingClientRect()
        const id = svg.closest('[data-card]')!.getAttribute('data-card')
        return [...svg.querySelectorAll('[data-part="warning-sign"], [data-part="streaks"]')].flatMap((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && (r.left < box.left - 0.5 || r.top < box.top - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5) ? [`${id} ${el.getAttribute('data-part')}`] : []
        })
      }),
    )
    expect(clipped).toEqual([])
  })

  test('the edge arrows stay out of the way with a mouse, show near their edge and on focus, and pan by one step', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const right = page.getByRole('button', { name: 'Look right' })
    await expect(right).toHaveCSS('opacity', '0')
    const box = (await region(page).boundingBox())!
    await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2 + 120)
    await expect(right).toHaveCSS('opacity', '1')
    await expect(page.getByRole('button', { name: 'Look left' })).toHaveCSS('opacity', '0')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await expect(right).toHaveCSS('opacity', '0')
    // Keyboard: focus shows it, and Enter pans one arrow-key step.
    const x0 = await panX(page)
    await right.focus()
    await expect(right).toHaveCSS('opacity', '1')
    await page.keyboard.press('Enter')
    await expect.poll(() => panX(page)).toBe(x0 + 80)
    // At the world's edge it does nothing and says so.
    for (let i = 0; i < 4; i++) await page.keyboard.press('Enter')
    const max = WORLD_W - (await viewportWidth(page))
    await expect.poll(() => panX(page)).toBe(max)
    await expect(right).toHaveAttribute('aria-disabled', 'true')
    await expect(right).toBeFocused()
    await page.getByRole('button', { name: 'Look left' }).focus()
    await page.keyboard.press('Enter')
    await expect(right).not.toHaveAttribute('aria-disabled')
  })

  test('hovering a place lifts it and swings its sign; with reduced motion the lift is instant and nothing swings', async ({ page }) => {
    await page.goto('#/explore')
    const lift = hotspot(page, 'shipyard').locator('.town-lift')
    await expect(lift).toHaveCSS('transform', 'none')
    const p = await pointOn(page, 'shipyard')
    await page.mouse.move(p.x, p.y)
    await expect(lift).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -4)')
    expect(await hotspot(page, 'shipyard').locator('[data-sign]').evaluate((el) => getComputedStyle(el).animationName)).toBe('town-sign-swing')
    await page.mouse.move(5, 5)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    const q = await pointOn(page, 'bridge')
    await page.mouse.move(q.x, q.y)
    const bridge = hotspot(page, 'bridge')
    expect(await bridge.locator('.town-lift').evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, -4)')
    expect(await bridge.locator('[data-sign]').evaluate((el) => getComputedStyle(el).animationName)).toBe('none')
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)
    expect(running, 'nothing moves under reduced motion').toBe(0)
  })
})

test.describe('the town on a touch screen', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true })

  test('the edge arrows are always there, so a tap does what a drag does', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const right = page.getByRole('button', { name: 'Look right' })
    await expect(right).toHaveCSS('opacity', '1')
    const x0 = await panX(page)
    await right.tap()
    await expect.poll(() => panX(page)).toBe(x0 + 80)
  })
})

// ---- The visual pass: decay and restoration, paint, sky, signboards, play (town redesign part 2) ----

/** Every running animation inside <main>, by name. */
const runningIn = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const t = (a.effect as KeyframeEffect | null)?.target
        return a.playState === 'running' && t instanceof Element && t.closest('main') !== null
      })
      .map((a) => (a as CSSAnimation).animationName ?? 'unknown'),
  )

/** Counts every time a [data-gleam] appears, from the first paint. */
async function countGleams(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { gleams: number }
    w.gleams = 0
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof Element && (n.matches('[data-gleam]') || n.querySelector('[data-gleam]'))) w.gleams++
    }).observe(document, { subtree: true, childList: true })
  })
}
const gleams = (page: Page) => page.evaluate(() => (window as unknown as { gleams: number }).gleams)

/**
 * Every painted colour in the town (computed fill, stroke and gradient stop colour of every element, so CSS classes and variables count)
 * that is zinc spark or another cyan or teal: within 30 degrees of zinc spark's CIELAB hue, with chroma over 15.
 * Elements inside `allow` are skipped.
 */
const zincLike = (page: Page, allow = '') =>
  page.evaluate((allow) => {
    const lab = (css: string) => {
      const m = css.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)
      if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return null
      const lin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
      const [r, g, b] = [lin(+m[1]!), lin(+m[2]!), lin(+m[3]!)]
      const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116)
      const fx = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047)
      const fy = f(0.2126 * r + 0.7152 * g + 0.0722 * b)
      const fz = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883)
      const A = 500 * (fx - fy)
      const B = 200 * (fy - fz)
      return { c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
    }
    const zinc = lab('rgb(63, 224, 197)')!
    const out: string[] = []
    for (const el of document.querySelectorAll('[data-town-world] *, [data-town-world]')) {
      if (allow && el.closest(allow)) continue
      const cs = getComputedStyle(el)
      for (const prop of ['fill', 'stroke', 'stopColor'] as const) {
        const v = cs[prop]
        if (!v || v === 'none') continue
        const c = lab(v)
        if (!c || c.c <= 15) continue
        const d = Math.abs(c.h - zinc.h) % 360
        if (Math.min(d, 360 - d) < 30) out.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} ${prop} ${v}`)
      }
    }
    return [...new Set(out)]
  }, allow)

test.describe('the town tells its story', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('unfixed places are heavily rusted with streaks and warning signs; the restored shipyard is clean and gleams once', async ({ page }) => {
    await page.goto('#/explore')
    for (const id of ['shipyard', 'bridge', 'pipeline']) {
      await expect(hotspot(page, id).locator('[data-part="warning-sign"]').first()).toBeVisible()
      expect(await hotspot(page, id).locator('[data-part="streaks"] path').count(), `${id} streaks`).toBeGreaterThan(0)
    }
    await seedProgress(page, SOLVED_SHIPYARD)
    await countGleams(page)
    await openAt(page, '#/explore?restored=shipyard')
    const ship = hotspot(page, 'shipyard')
    await expect(ship.locator('[data-gleam]')).toHaveCount(1)
    await expect(ship).toHaveAttribute('data-level', '0.00')
    // The gleam is zinc spark and sweeps once, then goes.
    await expect(ship.locator('.town-gleam-band')).toHaveCSS('fill', 'rgb(63, 224, 197)')
    // While it sweeps, the gleam is the only cyan or teal anywhere in the town.
    expect(await zincLike(page, '[data-gleam]')).toEqual([])
    await expect(ship.locator('[data-gleam]')).toHaveCount(0, { timeout: 3000 })
    await page.waitForTimeout(800)
    expect(await gleams(page)).toBe(1)
    // Restored means clean: no rust, no streaks, no warning sign.
    expect(await ship.locator('[fill^="var(--rust-"]').count()).toBe(0)
    await expect(ship.locator('[data-part="streaks"]')).toHaveCount(0)
    await expect(ship.locator('[data-part="warning-sign"]')).toHaveCount(0)
    // Zinc spark, or any cyan or teal, appears nowhere in the scene now (computed colours, not attributes).
    expect(await zincLike(page)).toEqual([])
    // A reload shows it clean with no gleam.
    await page.reload()
    await expect(ship).toHaveAttribute('data-level', '0.00')
    await page.waitForTimeout(800)
    expect(await gleams(page)).toBe(0)
  })

  test('the sky band shows under the bar, with the low sun upper left; no rust colours in the scenery', async ({ page }) => {
    await page.goto('#/explore')
    const view = (await region(page).boundingBox())!
    const sky = (await page.locator('[data-part="sky"]').boundingBox())!
    // The sky band fills the top of the first view.
    expect(sky.y).toBeLessThanOrEqual(view.y)
    expect(sky.y + sky.height - view.y).toBeGreaterThan(60)
    const sun = (await page.locator('[data-part="sun"]').boundingBox())!
    expect(sun.x + sun.width / 2).toBeLessThan(view.x + view.width / 3)
    expect(sun.y).toBeGreaterThanOrEqual(view.y)
    await expect(page.locator('.town-terrain [fill^="var(--rust-"], .town-decor [fill^="var(--rust-"]')).toHaveCount(0)
  })

  test('signboards show the stars earned and say Coming soon, in big enough type, smaller than before, clear of every place and nearest their own', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    const ship = hotspot(page, 'shipyard')
    await expect(ship.locator('[data-star="earned"]')).toHaveCount(2)
    await expect(ship.locator('[data-star="open"]')).toHaveCount(1)
    await expect(ship.locator('[data-star="earned"]').first()).toHaveCSS('fill', 'rgb(16, 42, 60)')
    for (const id of ['pier', 'market']) {
      // One plank holds the name and "Coming soon".
      await expect(hotspot(page, id).locator('.town-sign-plaque')).toHaveCount(1)
      await expect(hotspot(page, id).locator('.town-sign-line')).toHaveText(/Coming soon/)
      await expect(hotspot(page, id).locator('.town-outline polygon').first()).toHaveCSS('stroke-dasharray', /8/)
    }
    for (const id of Object.keys(UNSOLVED)) {
      const sign = hotspot(page, id).locator('[data-sign]')
      // The stars and words are drawn for the eye; the place's label says them.
      expect(await sign.evaluate((el) => el.closest('[aria-hidden="true"]') !== null), id).toBe(true)
      expect(parseFloat(await sign.locator('.town-sign-name').evaluate((el) => getComputedStyle(el).fontSize)), id).toBeGreaterThanOrEqual(16)
      expect(await sign.locator('.town-sign-name').evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/Bricolage/)
    }
    // No signboard covers a place's outline, nor another signboard.
    const clash = await page.evaluate(() => {
      // The whole signboard, posts included.
      const signs = [...document.querySelectorAll('[data-structure]')].map((el) => ({ id: el.getAttribute('data-structure'), r: el.querySelector('.town-sign')!.getBoundingClientRect() }))
      const out: string[] = []
      for (const el of document.querySelectorAll('[data-structure]')) {
        for (const poly of el.querySelectorAll<SVGPolygonElement>('.town-hit polygon')) {
          const m = poly.getScreenCTM()!
          for (const pt of poly.points) {
            const q = new DOMPoint(pt.x, pt.y).matrixTransform(m)
            for (const s of signs) if (q.x > s.r.left + 1 && q.x < s.r.right - 1 && q.y > s.r.top + 1 && q.y < s.r.bottom - 1) out.push(`${el.getAttribute('data-structure')} under the ${s.id} sign`)
          }
        }
      }
      for (const a of signs) for (const b of signs) if (a.id! < b.id! && a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) out.push(`${a.id}/${b.id} signs overlap`)
      return [...new Set(out)]
    })
    expect(clash).toEqual([])
    // Each signboard stands beside its own place: measured from the whole signboard to the nearest point on each
    // place's outline (edges, not only corners), its own place is close and every other place is at least twice as far.
    const near = await page.evaluate(() => {
      const els = [...document.querySelectorAll('[data-structure]')]
      const edges = (el: Element) =>
        [...el.querySelectorAll<SVGPolygonElement>('.town-hit polygon')].flatMap((poly) => {
          const m = poly.getScreenCTM()!
          const ps = [...poly.points].map((pt) => new DOMPoint(pt.x, pt.y).matrixTransform(m))
          return ps.map((p, i) => [p, ps[(i + 1) % ps.length]!] as const)
        })
      const toRect = (r: DOMRect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
      const gap = (r: DOMRect, es: (readonly [DOMPoint, DOMPoint])[]) =>
        Math.min(...es.flatMap(([p, q]) => Array.from({ length: 21 }, (_, k) => toRect(r, p.x + ((q.x - p.x) * k) / 20, p.y + ((q.y - p.y) * k) / 20))))
      return els.map((el) => {
        const r = el.querySelector('.town-sign')!.getBoundingClientRect()
        const own = gap(r, edges(el))
        const other = Math.min(...els.filter((o) => o !== el).map((o) => gap(r, edges(o))))
        return { id: el.getAttribute('data-structure')!, own: Math.round(own), other: Math.round(other), h: Math.round(r.height), top: r.top, left: r.left, right: r.right }
      })
    })
    for (const n of near) {
      expect(n.own, `${n.id} sign is close to its own place`).toBeLessThanOrEqual(24)
      expect(n.other, `${n.id} sign is at least twice as far from any other place`).toBeGreaterThanOrEqual(2 * Math.max(n.own, 10))
      expect(n.h, `${n.id} sign height`).toBeLessThanOrEqual(80)
    }
    // The pier and market signs are not a pair: they neither share a height nor stand side by side.
    const pierSign = near.find((n) => n.id === 'pier')!
    const marketSign = near.find((n) => n.id === 'market')!
    expect(Math.abs(pierSign.top - marketSign.top)).toBeGreaterThanOrEqual(40)
    expect(pierSign.right < marketSign.left || marketSign.right < pierSign.left).toBe(true)
  })

  test('the sign swings from the top of its posts', async ({ page }) => {
    await page.goto('#/explore')
    const sign = hotspot(page, 'bridge').locator('[data-sign]')
    expect(await sign.evaluate((el) => getComputedStyle(el).transformOrigin.split(' ')[1])).toBe('0px')
    const p = await pointOn(page, 'bridge')
    await page.mouse.move(p.x, p.y)
    expect(await sign.evaluate((el) => getComputedStyle(el).animationName)).toBe('town-sign-swing')
  })

  test('tapping a canoe rocks it and scatters the gulls, without opening a place or panning', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const canoe = page.locator('[data-ambient="canoe"]').first()
    expect(await canoe.evaluate((el) => el.closest('[aria-hidden="true"]') !== null)).toBe(true)
    const x0 = await panX(page)
    const y0 = await panY(page)
    const hash = new URL(page.url()).hash
    const b = (await canoe.locator('.town-canoe-hit').boundingBox())!
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await expect(canoe).toHaveAttribute('data-rocking', '')
    for (const g of await page.locator('[data-ambient="gull"]').all()) await expect(g).toHaveAttribute('data-scatter', '')
    expect(await runningIn(page)).toEqual(expect.arrayContaining(['town-rock', 'town-scatter-left']))
    expect({ x: await panX(page), y: await panY(page) }).toEqual({ x: x0, y: y0 })
    expect(new URL(page.url()).hash).toBe(hash)
    // It rocks twice and settles; the gulls drift back.
    await expect(canoe).not.toHaveAttribute('data-rocking', '', { timeout: 4000 })
    await expect(page.locator('[data-ambient="gull"][data-scatter]')).toHaveCount(0, { timeout: 5000 })
    // Canoes are play, not places: no outline and nothing focusable.
    expect(await page.locator('[data-ambient] [tabindex], [data-ambient] a, [data-ambient] .town-outline').count()).toBe(0)
  })

  test('a drag that starts on a canoe still pans, and does not rock it', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const canoe = page.locator('[data-ambient="canoe"]').first()
    const b = (await canoe.locator('.town-canoe-hit').boundingBox())!
    const x0 = await panX(page)
    await dragBy(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, 60, 0)
    await expect.poll(() => panX(page)).toBeLessThan(x0)
    await expect(canoe).not.toHaveAttribute('data-rocking', '')
    await expect(page.locator('[data-ambient="gull"][data-scatter]')).toHaveCount(0)
  })

  test('two big painted canoes are pulled up on the beach and one bobs at sea', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    const canoes = page.locator('[data-ambient="canoe"]')
    await expect(canoes.locator('.town-canoe-bob')).toHaveCount(1)
    expect(await canoes.locator('.town-canoe:not(.town-canoe-bob)').count()).toBe(2)
    for (const c of await canoes.all()) {
      if ((await c.locator('.town-canoe-bob').count()) > 0) continue
      const b = (await c.locator('.town-canoe-hit').boundingBox())!
      expect(b.width, 'a beached canoe is big enough to read and to tap').toBeGreaterThanOrEqual(100)
    }
  })

  test('painted canoes, umbrellas and walls use paint violet, never rust, and nothing in the town is cyan or teal', async ({ page }) => {
    await page.goto('#/explore')
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    expect(await zincLike(page)).toEqual([])
    expect(await page.locator('main [fill^="var(--paint-green"]').count()).toBe(0)
    expect(await page.locator('[data-ambient="canoe"] [fill^="var(--paint-"]').count()).toBeGreaterThan(0)
    expect(await page.locator('.town-decor [fill^="var(--paint-"]').count()).toBeGreaterThan(0)
    // Paint never touches steel.
    expect(await page.locator('[data-steel] [fill^="var(--paint-"]').count()).toBe(0)
  })
})

test.describe('the town story with reduced motion', () => {
  test.use({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })

  test('no gleam sweep, no bob, no rocking, nothing running; a canoe tap changes nothing visible', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    await countGleams(page)
    await openAt(page, '#/explore?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    await page.waitForTimeout(500)
    expect(await gleams(page)).toBe(0)
    const canoe = page.locator('[data-ambient="canoe"]').first()
    const b = (await canoe.locator('.town-canoe-hit').boundingBox())!
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    await page.waitForTimeout(200)
    await expect(canoe).not.toHaveAttribute('data-rocking', '')
    await expect(page.locator('[data-ambient="gull"][data-scatter]')).toHaveCount(0)
    expect(await runningIn(page)).toEqual([])
  })
})
