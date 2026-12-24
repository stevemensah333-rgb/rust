import { readFileSync, readdirSync, statSync } from 'node:fs'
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
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  await expect(page.getByText('Explore a coastal town, investigate corrosion through six interactive experiments, and discover how to protect the world around you.')).toBeVisible()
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

test('G08: the page runs hero, six investigations, how it works, Field Scan and notebook, careers, teachers and offline, footer', async ({ page }) => {
  await page.goto('/')
  const h2s = await page.locator('main h2').allInnerTexts()
  expect(h2s).toEqual([
    'Six experiments',
    'How an investigation works',
    'Look for corrosion in the real world',
    'Jobs that use this science',
    'For teachers',
    'Save your work and take it with you',
  ])
  await expect(page.locator('footer.landing-footer')).toBeVisible()

  // The secondary action takes the learner to the six investigations.
  await page.getByRole('button', { name: 'Explore the experiments' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Six experiments' })).toBeFocused()
  await expect(page.locator('.exp-row')).toHaveCount(6)

  // Field Scan and notebook: the existing field tasks and one curated example,
  // always labelled as curated. Field Scan is described as looking and writing,
  // never as recognition (the model is not released).
  const field = page.locator('section.landing-field')
  for (const task of ['Spot visible corrosion', 'Find a protective coating', 'Compare coated and uncoated']) {
    await expect(field.getByText(task, { exact: true })).toBeVisible()
  }
  await expect(field.getByRole('figure', { name: 'A curated example field note' })).toContainText('Curated example')
  await expect(field.getByRole('link', { name: 'Open Field Scan' })).toHaveAttribute('href', '#/field-scan')
  const fieldText = await field.innerText()
  for (const claim of [/recogni[sz]/i, /\bidentif/i, /\bdetect/i, /\bdiagnos/i, /\bai\b/i, /\bmodel\b/i, /artificial intelligence/i, /machine learning/i]) {
    expect(fieldText, `Field Scan section must not claim ${claim}`).not.toMatch(claim)
  }

  // Careers: the five sourced roles from the career cards, each after its lab (none after Exp5).
  const careers = page.locator('.career-row h3')
  await expect(careers).toHaveText(['Corrosion engineer', 'Materials engineer', 'Marine engineer', 'Coatings inspector', 'Cathodic protection technician'])
  await expect(page.locator('.career-row').last()).toContainText('After Experiment 6: Silver Pennies')

  // Teacher access and the local .rustcoast save/load stay on the page.
  const offline = page.locator('section.landing-offline')
  await expect(offline.getByRole('button', { name: /Save progress \(\.rustcoast\)/ })).toBeVisible()
  await expect(offline.getByRole('button', { name: 'Load saved progress' })).toBeVisible()
  await expect(page.locator('section.landing-teacher').getByRole('link', { name: 'Open the teacher workspace' })).toBeVisible()
})

test('G08: the bundled hero still shows at once in 3D, then the live scene replaces it in place', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rust-coast:landing-view', '3d'))
  // Hold the lazy 3D chunk back to see the first paint a slow connection gets.
  let release: () => void = () => undefined
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route(/CoastScene3D/, async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/')
  const poster = page.getByTestId('coast-poster').locator('img')
  await expect(poster).toBeVisible()
  await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1622)
  expect(new URL(await poster.evaluate((img: HTMLImageElement) => img.currentSrc)).pathname).toMatch(/\/assets\/hero-coast(-mobile)?-[\w-]+\.webp$/)
  await expect(page.locator('.coast-fallback')).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Town view' }).getByRole('button', { name: '3D', exact: true })).toHaveAttribute('aria-pressed', 'true')

  release()
  // With WebGL the scene draws and the still goes; without it the SVG illustration takes over.
  await expect
    .poll(async () => {
      if ((await page.locator('.coast-3d[data-ready="true"]').count()) > 0) return (await page.getByTestId('coast-poster').count()) === 0 ? 'live' : 'both'
      if ((await page.locator('.coast-fallback').count()) > 0) return 'fallback'
      return 'pending'
    }, { timeout: 20_000 })
    .toMatch(/^(live|fallback)$/)
})

test('G08: phones get the smaller still of the same frame', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('rust-coast:landing-view', '3d'))
  await page.route(/CoastScene3D/, () => undefined) // never answers: the still stays
  await page.goto('/')
  const poster = page.getByTestId('coast-poster').locator('img')
  await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1080)
  expect(await poster.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/hero-coast-mobile-[\w-]+\.webp$/)
})

test('G08: the hero images stay within their byte budgets, in the source and the build', () => {
  const budget = { 'hero-coast.webp': 200 * 1024, 'hero-coast-mobile.webp': 90 * 1024 } as const
  for (const [file, max] of Object.entries(budget)) {
    const bytes = readFileSync(`src/assets/landing/${file}`)
    expect(bytes.subarray(0, 4).toString('latin1') + bytes.subarray(8, 12).toString('latin1'), `${file} is a WebP`).toBe('RIFFWEBP')
    expect(bytes.length, `${file} bytes`).toBeLessThanOrEqual(max)
  }
  const built = readdirSync('dist/assets').filter((f) => /^hero-coast.*\.webp$/.test(f))
  expect(built).toHaveLength(2)
  for (const f of built) expect(statSync(`dist/assets/${f}`).size, f).toBeLessThanOrEqual(200 * 1024)
})

test('G08: the landing page makes no request beyond this site, top to bottom', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const seen: string[] = []
  page.on('request', (req) => seen.push(req.url()))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  await page.locator('footer.landing-footer').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1500)
  const foreign = seen.filter((u) => /^(https?|wss?):/.test(u) && new URL(u).origin !== origin)
  expect(foreign).toEqual([])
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
    await expect(page.getByRole('heading', { level: 1, name: /A coast under threat/ })).toBeVisible()
    // Measure contrast in the settled state, not while storage is still booting.
    await expect(page.getByRole('button', { name: /Load saved progress/ }).first()).toBeEnabled()
    await page.waitForTimeout(300)
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`), `accessibility violations at ${viewport.width}px`).toEqual([])
  }
})

test('in 2D the headline never sits over the illustration at 1280px and up', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rust-coast:landing-view', '2d'))
  for (const width of [1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.locator('.coast-fallback')).toBeVisible()
    // The bundled fonts use font-display: swap, so measure the headline only once
    // they are in (a wider fallback face briefly overhangs; seen once on CI Edge).
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const { textRight, pictureLeft } = await page.evaluate(() => {
      const range = document.createRange()
      const rights = [...document.querySelectorAll('.landing-h1-line')].map((line) => {
        range.selectNodeContents(line)
        return range.getBoundingClientRect().right
      })
      return { textRight: Math.max(...rights), pictureLeft: document.querySelector('.coast-fallback')!.getBoundingClientRect().left }
    })
    expect(textRight, `${width}px: headline right edge vs 2D picture left edge`).toBeLessThanOrEqual(pictureLeft)
  }
})

test('Start is above the fold at the reviewed desktop, tablet and phone sizes', async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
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
    await expect(page.getByRole('button', { name: 'Explore the experiments' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Load saved progress/ }).first()).toBeAttached()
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
  await expect(page.getByRole('heading', { level: 1, name: /A coast under threat/ })).toBeVisible()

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
