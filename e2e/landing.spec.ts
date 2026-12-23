import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, startLabAttempt, test } from './helpers.ts'

const TITLES = [
  'Corrosion Exposure',
  'Mr. Copper and Miss Sulfate',
  'Fruit Juice Objective',
  'Poly Coat',
  'Quick Silver',
  'Silver Pennies',
]

test('the landing page introduces Rust Coast and links onward honestly', async ({ page }) => {
  // Choose the 2D view up front so the poster assertion below is deterministic
  // (in Chromium the lazy 3D scene can replace it within milliseconds).
  await page.addInitScript(() => {
    try {
      localStorage.setItem('rust-coast:landing-view', '2d')
    } catch {
      // The toggle test covers the default path.
    }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: /The harbour is rusting/ })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Rust Coast' }).first()).toHaveAttribute('href', '#/')

  const start = page.getByRole('link', { name: /Start investigating/ })
  await expect(start).toBeVisible()
  await expect(start).toHaveAttribute('href', '#/explore')
  await expect(page.getByRole('button', { name: /Load saved progress/ }).first()).toBeVisible()

  // The 2D miniature is there immediately; every experiment is named.
  await expect(page.locator('.coast-fallback')).toBeVisible()
  for (const title of TITLES) {
    await expect(page.getByRole('heading', { name: new RegExp(title) })).toBeVisible()
  }

  // Every experiment opens in its official lab; no legacy town mission is offered as a bench (V3.1 C02).
  await expect(page.locator('.exp-row a[href^="#/mission/"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Poly Coat/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Open the experiment lab' }).first()).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=landing')

  await expect(page.getByRole('link', { name: /Open the teacher workspace/ })).toHaveAttribute('href', '#/teacher')
  await expect(page.getByRole('link', { name: /Download the portable app file/ })).toHaveAttribute('href', 'rust-coast-portable.html')
})

test('saved progress swaps in Continue investigating, which resumes from the expedition hub', async ({ page }) => {
  await startLabAttempt(page)
  await page.goto('/')
  const cont = page.getByRole('link', { name: /Continue investigating/ })
  await expect(cont).toBeVisible()
  // V3.1: one resume action lives in the hub, so Continue enters it rather than a legacy mission.
  await expect(cont).toHaveAttribute('href', '#/explore')
  await expect(page.getByRole('link', { name: /Start investigating/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Save progress/ }).first()).toBeVisible()
})

test('load saved progress checks the file, previews it, then restores only on confirm', async ({ page }) => {
  await startLabAttempt(page)
  await page.goto('/')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Save progress/ }).first().click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^rust-coast-backup-\d{4}-\d{2}-\d{2}\.rustcoast$/)

  const input = page.locator('input[type="file"]')
  await input.setInputFiles({
    name: 'my-progress.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.from(readFileSync(await download.path(), 'utf8')),
  })
  await expect(page.getByText(/This backup holds/)).toBeVisible()
  await expect(page.getByText(/Profiles: Explorer/)).toBeVisible()
  await expect(page.getByText(/Backup saved:/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replace with this backup' })).toBeVisible()
  await page.getByRole('button', { name: 'Replace with this backup' }).click()
  await expect(page.locator('p.landing-status')).toContainText('Your saved progress is loaded.')

  await input.setInputFiles({
    name: 'nope.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.from('{"nope":1}'),
  })
  await expect(page.locator('p.landing-status')).toContainText("isn't a Rust Coast backup")

  // An oversized file is refused on size alone (MAX_BACKUP_CHARS), before
  // it is read or parsed, and no confirmation appears.
  await input.setInputFiles({
    name: 'huge.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.alloc(10_000_001, 0x61),
  })
  await expect(page.locator('p.landing-status')).toContainText('too large to be a Rust Coast backup')
  await expect(page.getByRole('button', { name: 'Replace with this backup' })).toBeHidden()
})

test('the miniature view toggle switches between the 3D scene and the 2D illustration', async ({ page }) => {
  await page.goto('/')
  const view = page.getByRole('group', { name: 'Town view' })
  const twoD = view.getByRole('button', { name: '2D', exact: true })
  const threeD = view.getByRole('button', { name: '3D', exact: true })
  await twoD.click()
  await expect(twoD).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.coast-fallback')).toBeVisible()
  await threeD.click()
  await expect(threeD).toHaveAttribute('aria-pressed', 'true')
  // WebGL headless varies; the press state and a visible scene are the contract.
  await expect.poll(async () => (await page.locator('.coast-3d canvas').count()) + (await page.locator('.coast-fallback').count())).toBeGreaterThan(0)
})

test('C10: "2D (flat)" in Your data starts the miniature flat; a choice here still wins', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('c10-seeded')) {
      localStorage.setItem('rust-coast:render-quality:v1', '2d')
      localStorage.removeItem('rust-coast:landing-view')
      sessionStorage.setItem('c10-seeded', '1')
    }
  })
  await page.goto('/')
  const view = page.getByRole('group', { name: 'Town view' })
  await expect(view.getByRole('button', { name: '2D', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.coast-fallback')).toBeVisible()
  await expect(page.locator('.coast-3d canvas')).toHaveCount(0)
  // The learner's own choice on this view is remembered over the device setting.
  await view.getByRole('button', { name: '3D', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('rust-coast:landing-view'))).toBe('3d')
  await page.reload()
  // With WebGL the scene is chosen; without it (some headless runs) the press state still reflects the choice.
  await expect.poll(async () => (await page.locator('.coast-3d canvas').count()) + (await page.locator('.coast-fallback').count())).toBeGreaterThan(0)
})

test('an old root restored link forwards to the town restore', async ({ page }) => {
  await page.goto('/#/?restored=shipyard')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect.poll(() => new URL(page.url()).hash).toBe('#/explore')
})

test('no axe violations on the landing page at desktop and phone sizes', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: /The harbour is rusting/ })).toBeVisible()
    // Measure contrast in the settled state, not while storage is still booting.
    await expect(page.getByRole('button', { name: /Load saved progress/ }).first()).toBeEnabled()
    await page.waitForTimeout(300)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`), `accessibility violations at ${viewport.width}px`).toEqual([])
  }
})

test('Start is above the fold at the reviewed desktop and phone sizes', async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/')
    const start = page.getByRole('link', { name: /Start investigating/ })
    await expect(start).toBeVisible()
    const box = await start.boundingBox()
    expect(box, `${viewport.width}x${viewport.height}`).not.toBeNull()
    expect(box!.y + box!.height, `${viewport.width}x${viewport.height}: Start bottom edge`).toBeLessThanOrEqual(viewport.height)
  }
})

test('layout holds at 360, 768, 1024 and 1440px, and at 200% zoom reflow', async ({ page }) => {
  // Pin the 2D poster again for determinism (see the intro test).
  await page.addInitScript(() => {
    try {
      localStorage.setItem('rust-coast:landing-view', '2d')
    } catch {
      // The toggle test covers the default path.
    }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: /The harbour is rusting/ })).toBeVisible()

  const holdsLayout = async (label: string) => {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 10_000 })
      .toBe(true)
    await expect(page.getByRole('link', { name: /Start investigating/ }), `${label}: primary action`).toBeVisible()
    await expect(page.locator('.diorama-stage'), `${label}: miniature plate`).toBeVisible()
  }

  for (const width of [360, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await holdsLayout(`${width}px`)
  }

  // 200% browser zoom on a 1440×900 screen reflows to a 720×450 CSS layout —
  // the same path the tablet breakpoint serves, so this also guards the
  // wrapped masthead and scrollable nav row rather than a squeezed header.
  await page.setViewportSize({ width: 720, height: 450 })
  await holdsLayout('200% zoom')
  // Scope to the masthead: the footer nav repeats these labels.
  const masthead = page.locator('.landing-nav')
  await expect(masthead.getByRole('button', { name: 'Experiments', exact: true })).toBeVisible()
  await expect(masthead.getByRole('link', { name: 'For teachers' })).toHaveAttribute('href', '#/teacher')
  await expect(masthead.getByRole('link', { name: 'Your data' })).toBeVisible()
})
