// Performance and accessibility walk-through of the Explore town.
// Measures frame rates for a 3 s drag pan, a keyboard glide to the pipeline and
// the restore from ?restored=shipyard, takes screenshots, and runs axe at four
// viewports. It reports; it does not pass or fail on frame rate. See
// scripts/perf/README.md for how to run it.
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from '../../e2e/helpers.ts'

const OUT = resolve(process.env.PERF_OUT ?? 'scripts/perf/out')
// 4 imitates a slow laptop on a fast machine. Use 1 on a real Chromebook.
const THROTTLE = Number(process.env.PERF_CPU_THROTTLE ?? '4')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const REGION = 'The town. Drag or use the arrow keys to look around.'

test.use({ viewport: { width: 1366, height: 768 } })

type Fps = { label: string; seconds: number; frames: number; fps: number; worstFrameMs: number; worstFrameAt: number; slowFrames: number }
const fpsResults: Fps[] = []
const axeResults: { screen: string; viewport: string; violations: { id: string; impact: string | null | undefined; nodes: number; help: string; targets: string[] }[] }[] = []

// A small copy of the solved-shipyard progress record (e2e/town.spec.ts has the same one).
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

async function seed(page: Page, record: Record<string, unknown>) {
  await page.goto('#/')
  await page.getByRole('heading', { level: 1, name: 'Explore the town' }).waitFor()
  await page.evaluate(
    (rec) =>
      new Promise<void>((res, rej) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => rej(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('progress', 'readwrite')
          tx.objectStore('progress').put(rec)
          tx.oncomplete = () => {
            open.result.close()
            res()
          }
          tx.onerror = () => rej(tx.error)
        }
      }),
    record,
  )
}

async function startFrames(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __f: { times: number[]; on: boolean } }
    w.__f = { times: [], on: true }
    const tick = (t: number) => {
      if (!w.__f.on) return
      w.__f.times.push(t)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

/** `skip` drops that many frames from the start (used to separate the town's first paint from an animation that begins with it). */
async function stopFrames(page: Page, label: string, skip = 0) {
  const times = await page.evaluate(() => {
    const w = window as unknown as { __f: { times: number[]; on: boolean } }
    w.__f.on = false
    return w.__f.times
  })
  const kept = times.slice(skip)
  const gaps = kept.slice(1).map((t, i) => t - kept[i]!)
  const seconds = (kept.at(-1)! - kept[0]!) / 1000
  fpsResults.push({
    label,
    seconds: Math.round(seconds * 100) / 100,
    frames: gaps.length,
    fps: Math.round((gaps.length / seconds) * 10) / 10,
    worstFrameMs: Math.round(Math.max(...gaps)),
    worstFrameAt: gaps.indexOf(Math.max(...gaps)) + 1,
    slowFrames: gaps.filter((g) => g > 50).length,
  })
}

let shot = 0
async function screenshot(page: Page, name: string) {
  shot += 1
  await page.screenshot({ path: `${OUT}/${String(shot).padStart(2, '0')}-${name}.png` })
}

async function axe(page: Page, screen: string, viewport: string) {
  const res = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  axeResults.push({
    screen,
    viewport,
    violations: res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) })),
  })
}

const town = (page: Page) => page.getByRole('region', { name: REGION })
const panX = async (page: Page) => Number(await page.locator('[data-pan-x]').getAttribute('data-pan-x'))
const panY = async (page: Page) => Number(await page.locator('[data-pan-y]').getAttribute('data-pan-y'))
const heading = (page: Page) => expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible({ timeout: 20_000 })

/** Waits until the pan has not changed for 300 ms. */
async function panSettled(page: Page) {
  let last = ''
  let since = Date.now()
  for (let i = 0; i < 100; i++) {
    const now = `${await panX(page)},${await panY(page)}`
    if (now !== last) {
      last = now
      since = Date.now()
    } else if (Date.now() - since >= 300) return
    await page.waitForTimeout(50)
  }
}

test('town: frame rates, screenshots and axe at four viewports', async ({ page }) => {
  test.setTimeout(240_000)
  const cdp: CDPSession = await page.context().newCDPSession(page)
  mkdirSync(OUT, { recursive: true })
  await page.goto('#/')
  await heading(page)
  const busy = () => page.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 2e7; i++) x += i % 7; return performance.now() - t + (x < 0 ? 1 : 0) })
  const before = await busy()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
  const after = await busy()
  console.log(`THROTTLE CHECK: busy loop ${before.toFixed(0)} ms unthrottled, ${after.toFixed(0)} ms throttled (${(after / before).toFixed(1)}×)`)

  // 1. Continuous drag pan for 3 s, swinging the scene left and right.
  await expect(town(page)).toBeVisible()
  await screenshot(page, 'town')
  const box = (await town(page).boundingBox())!
  // Start away from the edge arrows (they show near the edges) and the structures.
  const cx = box.x + 160
  const cy = box.y + 30
  const x0 = await panX(page)
  await startFrames(page)
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  const t0 = Date.now()
  let maxMove = 0
  for (let i = 0; Date.now() - t0 < 3000; i++) {
    const dx = Math.sin((Date.now() - t0) / 400) * 100
    maxMove = Math.max(maxMove, Math.abs(dx))
    await page.mouse.move(cx + dx, cy + Math.sin((Date.now() - t0) / 700) * 60)
  }
  await page.mouse.up()
  await stopFrames(page, 'Drag pan (3 s)')
  console.log(`DRAG PAN: pan-x went from ${x0} to ${await panX(page)}, pointer swing up to ${maxMove.toFixed(0)} px`)

  // 2. Keyboard glide to the pipeline: the edge arrows to the top-left corner, then Tab to it.
  for (const name of ['Look left', 'Look up']) {
    await page.getByRole('button', { name }).focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter')
  }
  await panSettled(page)
  const pipe = page.locator('[data-structure="pipeline"]')
  await town(page).focus()
  const gx = await panX(page)
  const gy = await panY(page)
  await startFrames(page)
  for (let i = 0; i < 40; i++) {
    if (await pipe.evaluate((el) => el === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await expect(pipe).toBeFocused()
  await panSettled(page)
  await stopFrames(page, 'Keyboard glide to the pipeline')
  console.log(`GLIDE: pan moved from ${gx},${gy} to ${await panX(page)},${await panY(page)}`)

  // 3. The restore from ?restored=shipyard, with a solved shipyard.
  await seed(page, SOLVED_SHIPYARD)
  await page.goto('about:blank')
  // The restore only plays on a fresh load, so a page script starts the frame
  // counter the moment the town's heading appears.
  await page.addInitScript(() => {
    if (!location.hash.includes('restored=')) return
    const w = window as unknown as { __f: { times: number[]; on: boolean } }
    w.__f = { times: [], on: false }
    const tick = (t: number) => {
      if (!w.__f.on) return
      w.__f.times.push(t)
      requestAnimationFrame(tick)
    }
    const watch = new MutationObserver(() => {
      if (!document.querySelector('h1')?.textContent?.includes('Explore the town')) return
      watch.disconnect()
      w.__f.on = true
      requestAnimationFrame(tick)
    })
    watch.observe(document, { childList: true, subtree: true })
  })
  await page.goto('#/?restored=shipyard')
  const status = page.locator('main p[role="status"]')
  await expect(status).toHaveText('The shipyard is restored.', { timeout: 20_000 })
  await panSettled(page)
  // The restore starts with the town's first paint (the same long frames appear on a plain load).
  // Report both: every frame, and the frames after the first paint (skipping the first 10).
  const restoreTimes = await page.evaluate(() => (window as unknown as { __f: { times: number[] } }).__f.times.slice())
  await page.evaluate((t) => { const w = window as unknown as { __f: { times: number[]; on: boolean } }; w.__f.times = t }, restoreTimes)
  await stopFrames(page, 'Restore, all frames from the heading appearing (includes first paint)')
  await page.evaluate((t) => { const w = window as unknown as { __f: { times: number[]; on: boolean } }; w.__f.times = t; w.__f.on = false }, restoreTimes)
  await stopFrames(page, 'Restore, after the first paint (frames 11 on)', 10)
  await expect.poll(() => new URL(page.url()).hash).toBe('#/')
  await screenshot(page, 'town-after-restore')
  await expect(page.locator('[data-structure="shipyard"]')).toHaveAttribute('data-level', '0.00')

  // 4. A coming-soon message.
  await page.goto('about:blank')
  await page.goto('#/')
  await heading(page)
  await page.getByRole('list', { name: 'Places' }).getByRole('button', { name: 'Pier. Coming soon' }).evaluate((el: HTMLElement) => el.click())
  await expect(status).toHaveText('The pier is coming soon.')
  await screenshot(page, 'coming-soon')

  // 5. Axe and screenshots at four viewports.
  for (const [w, h, name] of [
    [1366, 768, 'laptop 1366×768'],
    [1024, 768, 'tablet 1024×768'],
    [844, 390, 'phone landscape 844×390'],
    [390, 844, 'phone portrait 390×844'],
  ] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('about:blank')
    await page.goto('#/')
    await heading(page)
    await page.waitForTimeout(400)
    if (w === 844) await screenshot(page, 'phone-landscape')
    if (w === 390) await screenshot(page, 'phone-portrait')
    await axe(page, 'town', name)
  }
  // The restored town and the coming-soon message under axe too.
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('about:blank')
  await page.goto('#/')
  await heading(page)
  await page.getByRole('list', { name: 'Places' }).getByRole('button', { name: 'Market. Coming soon' }).evaluate((el: HTMLElement) => el.click())
  await expect(status).toHaveText('The market is coming soon.')
  await axe(page, 'town with a coming-soon message', 'laptop 1366×768')

  writeFileSync(`${OUT}/town-results.json`, JSON.stringify({ throttle: THROTTLE, fpsResults, axeResults }, null, 2))
  console.log(`\nCPU throttle ${THROTTLE}×. Frame rates:`)
  for (const f of fpsResults) console.log(`  ${f.label}: ${f.fps} fps, slowest frame ${f.worstFrameMs} ms (frame ${f.worstFrameAt}), ${f.slowFrames} frames over 50 ms (${f.frames} frames in ${f.seconds} s)`)
  const bad = axeResults.filter((a) => a.violations.length > 0)
  console.log(`axe: ${axeResults.length} checks, ${bad.length} with problems`)
  for (const a of axeResults) console.log(`  ${a.screen} at ${a.viewport}: ${a.violations.length === 0 ? '0 violations' : a.violations.map((v) => `${v.id} (${v.nodes})`).join(', ')}`)
  console.log(`Screenshots and town-results.json are in ${OUT}`)
})
