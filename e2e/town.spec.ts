import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect, seedProgress, test } from './helpers.ts'

for (const [id, name] of [['bridge', 'The bridge'], ['pipeline', 'The pipeline']]) {
  test(`the ${id} route says the mission is being built, with a way back`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This mission is being built. Check back soon.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/')
  })
}

for (const [id, name] of [['pier', 'The pier'], ['market', 'The market']]) {
  test(`the ${id} route says it opens later`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This place opens later in the game.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/')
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
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/?restored=shipyard')
})

// ---- The town (Task 8) ----

// Mirrors src/content/town.ts (Story and Game values), as the other specs mirror the words.
const UNSOLVED: Record<string, string> = { shipyard: '0.65', bridge: '0.55', pipeline: '0.70', pier: '0.80', market: '0.35' }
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

/** A point in the viewport's top-left corner, away from every structure and Look button. */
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

test.describe('the town at 1366×768', () => {
  test.use({ viewport: { width: 1366, height: 768 } })

  test('explore opens on the town with five places: three links and two coming-soon buttons', async ({ page }) => {
    await page.goto('#/')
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
    await page.goto('#/')
    await expect(region(page)).toBeVisible()
    await expect(hotspot(page, 'shipyard')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1366)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(768)
    const view = (await region(page).boundingBox())!
    const ship = (await hotspot(page, 'shipyard').boundingBox())!
    expect(ship.x).toBeGreaterThanOrEqual(view.x)
    expect(ship.y).toBeGreaterThanOrEqual(view.y)
    expect(ship.x + ship.width).toBeLessThanOrEqual(view.x + view.width)
    expect(ship.y + ship.height).toBeLessThanOrEqual(view.y + view.height)
  })

  test('tapping a coming-soon place says so and goes nowhere', async ({ page }) => {
    await page.goto('#/')
    await expect(status(page)).toHaveText('')
    const p = await pointOn(page, 'pier')
    await page.mouse.click(p.x, p.y)
    await expect(status(page)).toHaveText('The pier is coming soon.')
    expect(new URL(page.url()).hash).toBe('#/')
  })

  test('coming soon answers Enter and Space and never navigates', async ({ page }) => {
    await page.goto('#/')
    const market = region(page).getByRole('button', { name: 'Market. Coming soon' })
    await market.focus()
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('The market is coming soon.')
    const pier = region(page).getByRole('button', { name: 'Pier. Coming soon' })
    await pier.focus()
    await page.keyboard.press('Space')
    await expect(status(page)).toHaveText('The pier is coming soon.')
    // The Places list's buttons say the same.
    await tap(page, page.getByRole('list', { name: 'Places' }).getByRole('button', { name: 'Market. Coming soon' }))
    await expect(status(page)).toHaveText('The market is coming soon.')
    expect(new URL(page.url()).hash).toBe('#/')
  })

  test('drag pans gently and stops at the edge', async ({ page }) => {
    await page.goto('#/')
    await expect(region(page)).toHaveCSS('touch-action', 'none')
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

  test('a short drag that ends on the shipyard still opens it; a long drag does not', async ({ page }) => {
    await page.goto('#/')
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
    expect(new URL(page.url()).hash).toBe('#/')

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
    expect(new URL(page.url()).hash).toBe('#/')

    // Short: under 6 px. That is a tap.
    const q = await pointOn(page, 'shipyard')
    await dragBy(page, q, 3, 0)
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  })

  test('after a long drag, Enter on the shipyard still opens it', async ({ page }) => {
    await page.goto('#/')
    const box = (await region(page).boundingBox())!
    await dragBy(page, { x: box.x + box.width - 30, y: box.y + box.height - 30 }, -300, -100)
    await region(page).getByRole('link', { name: /^Shipyard\. / }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#\/mission\/shipyard$/)
  })

  test('arrow keys and the Look buttons pan; Tab to an off-screen place pans to show it', async ({ page }) => {
    await page.goto('#/')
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
    const right = page.getByRole('button', { name: 'Look right' })
    await right.click()
    await expect.poll(() => panX(page)).toBeGreaterThan(x0)
    // Look down must really move the view, so start where there is room below.
    const yMax = await region(page).evaluate((el) => 900 - el.clientHeight)
    if ((await panY(page)) >= yMax) {
      await page.getByRole('button', { name: 'Look up' }).click()
      await expect.poll(() => panY(page)).toBeLessThan(yMax)
    }
    const y0 = await panY(page)
    await page.getByRole('button', { name: 'Look down' }).click()
    await expect.poll(() => panY(page)).toBeGreaterThan(y0)
    // Back to the top-left corner, where the pipeline is out of sight.
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Look left' }).click()
    for (let i = 0; i < 12; i++) await page.getByRole('button', { name: 'Look up' }).click()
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
    await page.goto('#/')
    for (const [id, level] of Object.entries(UNSOLVED)) await expect(hotspot(page, id)).toHaveAttribute('data-level', level)
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.reload()
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(hotspot(page, 'bridge')).toHaveAttribute('data-level', UNSOLVED.bridge!)
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('aria-label', /Solved, 2 of 3 stars/)
  })

  test('rust only on steel', async ({ page }) => {
    await page.goto('#/')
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
    await page.goto('#/')
    await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
    for (const [id, level] of Object.entries(UNSOLVED)) await expect(hotspot(page, id)).toHaveAttribute('data-level', level)
    expect(errors).toEqual([])
  })

  test('back from a solved shipyard: the view glides to the shipyard and the rust peels away, once', async ({ page }) => {
    await seedProgress(page, SOLVED_SHIPYARD)
    await page.goto('about:blank')
    await page.goto('#/?restored=shipyard')
    const ship = hotspot(page, 'shipyard')
    await expect.poll(async () => Number(await ship.getAttribute('data-level'))).toBeGreaterThan(0)
    await expect(ship).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    await expect.poll(() => new URL(page.url()).hash).toBe('#/')
    await page.reload()
    await expect(ship).toHaveAttribute('data-level', '0.00')
    await page.waitForTimeout(500)
    await expect(status(page)).toHaveText('')
  })

  test('a restore link for an unsolved or unknown place does nothing', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await openAt(page, '#/?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.65')
    await page.waitForTimeout(1500)
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.65')
    await expect(status(page)).toHaveText('')
    await openAt(page, '#/?restored=nope')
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
    await openAt(page, '#/?restored=shipyard')
    await expect(hotspot(page, 'shipyard')).toHaveAttribute('data-level', '0.00')
    await expect(status(page)).toHaveText('The shipyard is restored.')
    const x = await page.locator('[data-pan-x]').getAttribute('data-pan-x')
    expect(Number.isFinite(Number(x)) && x !== null && x !== '').toBe(true)
  })

  test('ambient life is sparse', async ({ page }) => {
    await page.goto('#/')
    for (const [kind, n] of Object.entries(AMBIENT)) await expect(page.locator(`[data-ambient="${kind}"]`)).toHaveCount(n)
    // Nothing alive is ever painted in rust colours, and none of it can be touched.
    await expect(page.locator('[data-ambient] [fill^="var(--rust-"]')).toHaveCount(0)
  })

  test('keyboard: every place is reachable by Tab and shows a focus ring', async ({ page }) => {
    await page.goto('#/')
    await expect(region(page)).toBeVisible()
    await tabTo(page, region(page))
    expect(await focusRingShows(page), 'the viewport shows a focus ring').toBe(true)
    for (const id of ['shipyard', 'market', 'bridge', 'pier', 'pipeline']) {
      await tabTo(page, hotspot(page, id))
      expect(await focusRingShows(page), `the ${id} shows a focus ring`).toBe(true)
    }
    for (const name of ['Look left', 'Look right', 'Look up', 'Look down']) {
      await tabTo(page, page.getByRole('button', { name }))
      expect(await focusRingShows(page), `${name} shows a focus ring`).toBe(true)
    }
    const places = page.getByRole('list', { name: 'Places' })
    for (const item of await places.locator('a, button').all()) {
      await tabTo(page, item)
      expect(await focusRingShows(page), 'a place in the list shows a focus ring').toBe(true)
    }
  })

  test('no axe violations on the town at 1366×768, 1024×768, 844×390 and 390×844, and with the coming-soon message showing', async ({ page }) => {
    for (const [width, height] of [[1366, 768], [1024, 768], [844, 390], [390, 844]] as const) {
      await page.setViewportSize({ width, height })
      await page.goto('about:blank')
      await page.goto('#/')
      await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
      await expect(page.getByRole('link', { name: /^Shipyard\. / }).first()).toBeVisible()
      await expectNoAxeViolations(page, `${width}×${height}`)
    }
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('about:blank')
    await page.goto('#/')
    await region(page).getByRole('button', { name: 'Pier. Coming soon' }).focus()
    await page.keyboard.press('Enter')
    await expect(status(page)).toHaveText('The pier is coming soon.')
    await expectNoAxeViolations(page, 'the coming-soon message')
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
    await openAt(page, '#/?restored=shipyard')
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
    await page.goto('#/')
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
    await page.goto('#/')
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
    await page.getByRole('button', { name: 'Look left' }).click()
    await expect.poll(() => panX(page)).toBeLessThan(wideMax)
    expect(errors).toEqual([])
  })
})
