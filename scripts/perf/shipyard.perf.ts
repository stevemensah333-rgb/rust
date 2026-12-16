// Performance and accessibility walk-through of the shipyard mission.
// Plays the whole mission at 1366×768, measures frame rates during the time
// dial sweep, the drop dive and the 20-year fast-forward, screenshots every
// screen and runs axe on each one. It reports; it does not pass or fail on
// frame rate. See scripts/perf/README.md for how to run it.
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { CDPSession, Page } from '@playwright/test'
import { expect, test } from '../../e2e/helpers.ts'

const OUT = resolve(process.env.PERF_OUT ?? 'scripts/perf/out')
// 4 imitates a slow laptop on a fast machine. Use 1 on a real Chromebook.
const THROTTLE = Number(process.env.PERF_CPU_THROTTLE ?? '4')
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

test.use({ viewport: { width: 1366, height: 768 } })

type Fps = { label: string; seconds: number; frames: number; fps: number; worstFrameMs: number; slowFrames: number }
const fpsResults: Fps[] = []
const axeResults: { screen: string; violations: { id: string; impact: string | null | undefined; nodes: number; help: string; targets: string[] }[] }[] = []
let shot = 0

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

async function stopFrames(page: Page, label: string) {
  const times = await page.evaluate(() => {
    const w = window as unknown as { __f: { times: number[]; on: boolean } }
    w.__f.on = false
    return w.__f.times
  })
  const gaps = times.slice(1).map((t, i) => t - times[i]!)
  const seconds = (times.at(-1)! - times[0]!) / 1000
  const r: Fps = {
    label,
    seconds: Math.round(seconds * 100) / 100,
    frames: gaps.length,
    fps: Math.round((gaps.length / seconds) * 10) / 10,
    worstFrameMs: Math.round(Math.max(...gaps)),
    slowFrames: gaps.filter((g) => g > 50).length,
  }
  fpsResults.push(r)
}

async function step(page: Page, screen: string) {
  // Let short fades finish so screenshots and contrast are measured on what is painted.
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity).length),
      { timeout: 15_000 },
    )
    .toBe(0)
  shot += 1
  await page.screenshot({ path: `${OUT}/${String(shot).padStart(2, '0')}-${screen}.png` })
  const res = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  axeResults.push({
    screen,
    violations: res.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) })),
  })
}

const h1 = (page: Page, name: string) => expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 20_000 })
const dial = (page: Page) => page.getByRole('slider', { name: 'Time in the water' })

test('shipyard mission: frame rates, screenshots and axe on every screen', async ({ page }) => {
  test.setTimeout(240_000)
  const cdp: CDPSession = await page.context().newCDPSession(page)
  await page.goto('#/')
  const busy = () => page.evaluate(() => { const t = performance.now(); let x = 0; for (let i = 0; i < 2e7; i++) x += i % 7; return performance.now() - t + (x < 0 ? 1 : 0) })
  mkdirSync(OUT, { recursive: true })
  const before = await busy()
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE })
  const after = await busy()
  console.log(`THROTTLE CHECK: busy loop ${before.toFixed(0)} ms unthrottled, ${after.toFixed(0)} ms throttled (${(after / before).toFixed(1)}×)`)

  // Other screens first.
  for (const [hash, heading, name] of [
    ['#/', 'Explore the town', 'explore'],
    ['#/student', 'Student', 'student'],
    ['#/teacher', 'Teacher', 'teacher'],
    ['#/data', 'Your data', 'your-data'],
  ] as const) {
    await page.goto(hash)
    await h1(page, heading)
    await step(page, name)
  }

  const line = page.locator('[aria-live="polite"]')
  await page.goto('#/mission/shipyard')
  await expect(line).toContainText('My new propeller is copper.', { timeout: 20_000 })
  await step(page, 'brief')
  await page.getByRole('button', { name: 'Skip', exact: true }).click()

  await h1(page, 'Quick tour')
  await step(page, 'tutorial')
  await page.getByRole('button', { name: 'Skip tutorial' }).click()

  await h1(page, 'Lab bench')
  await step(page, 'bench-empty')
  for (const [metal, slot] of [['Steel', /^Left slot/], ['Copper', /^Right slot/]] as const) {
    await page.getByRole('button', { name: metal, exact: true }).click()
    await page.getByRole('button', { name: slot }).click()
  }
  await page.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
  await page.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
  await expect(page.getByText(/0\.3[1-4]/).first()).toBeVisible({ timeout: 10_000 })
  await step(page, 'bench-built')
  // The reset question.
  await page.getByRole('button', { name: 'Reset experiment' }).click()
  await step(page, 'reset-question')
  await page.getByRole('button', { name: 'Keep going' }).click()
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('radio', { name: 'Steel' }).check()
  await page.getByRole('button', { name: 'Lock in my prediction' }).click()
  await step(page, 'predict')
  await page.getByRole('button', { name: 'Next' }).click()

  // Run: sweep the time dial with the pointer for about 3 s (sky sweep + rust redraw).
  await expect(dial(page)).toBeVisible()
  const box = (await dial(page).boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const r = box.width * 0.32
  await startFrames(page)
  await page.mouse.move(cx, cy - r)
  await page.mouse.down()
  const t0 = Date.now()
  const seen = new Set<string>()
  for (let i = 0; Date.now() - t0 < 3000; i++) {
    const a = ((i % 120) / 120) * Math.PI * 1.6 - Math.PI * 0.8
    await page.mouse.move(cx + r * Math.sin(a), cy - r * Math.cos(a))
    if (i % 10 === 0) seen.add((await dial(page).getAttribute('aria-valuetext')) ?? '')
  }
  console.log(`DIAL VALUES SEEN DURING SWEEP: ${[...seen].join(', ')}`)
  await page.mouse.up()
  await stopFrames(page, 'Time dial sweep (run step: sky sweep and rust redraw)')
  await dial(page).focus()
  await page.keyboard.press('Home')
  for (let i = 0; i < 6; i++) await page.keyboard.press('PageUp')
  await expect(dial(page)).toHaveAttribute('aria-valuetext', '1 year')
  await step(page, 'run-1-year')
  await page.getByRole('button', { name: 'See what happened' }).click()

  await h1(page, 'What happened')
  await step(page, 'observe')

  // The dive: measure from the tap through the expansion and 3 s of the atom view.
  await startFrames(page)
  await page.getByRole('button', { name: 'Look inside the drop' }).click()
  const dive = page.getByRole('dialog', { name: 'Inside the drop' })
  await expect(dive).toBeVisible()
  await page.waitForTimeout(3500) // measurement window, not a test wait
  await stopFrames(page, 'Drop dive (expanding mask + atom view, 3.5 s)')
  await step(page, 'dive')
  await page.getByRole('button', { name: 'Back to the bench' }).click()
  await page.getByRole('button', { name: 'Explain it' }).click()

  await page.getByRole('radio', { name: 'Copper is a stronger metal' }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByText('Look at which metal the electrons left in the drop.').first()).toBeVisible()
  await step(page, 'explain-hint')
  await page.getByRole('radio', { name: /^Steel is more active/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()
  await page.getByRole('radio', { name: /^Through the metal wire/ }).check()
  await page.getByRole('button', { name: 'Check' }).click()

  await h1(page, 'Fix the boat')
  await page.getByRole('radio', { name: /^Zinc/ }).check()
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Add an anode' }).click()
  await step(page, 'fix-over-budget')
  // Back down to a failing fix first, to see the failure card and scene.
  await page.getByRole('radio', { name: /^Aluminium/ }).check()
  const fewer = page.getByRole('button', { name: 'Remove an anode' })
  while (!(await page.getByTestId('anode-count').textContent())?.startsWith('1 ')) await fewer.click()
  await expect(page.getByTestId('anode-count')).toHaveText(/1 anode/)
  // The fast-forward time-lapse (2.5 s animation).
  await startFrames(page)
  await page.getByRole('button', { name: 'Fast-forward 20 years' }).click()
  await expect(page.getByText(/The (hull failed|anodes ran out) after \d+ years?/)).toBeVisible({ timeout: 20_000 })
  await stopFrames(page, 'Fast-forward time-lapse (fix step: dial + hull rust, 2.5 s)')
  await step(page, 'outcome-failed')
  await page.getByRole('button', { name: 'Continue' }).click()
  await step(page, 'failure-scene')
  await page.getByRole('button', { name: /Skip|Done/ }).first().click()

  // Back on the bench: run through again to a surviving fix.
  await h1(page, 'Lab bench')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click().catch(() => {})
  for (let guard = 0; guard < 6; guard++) {
    if (await page.getByRole('heading', { level: 1, name: 'Fix the boat' }).isVisible()) break
    const next = page.getByRole('button', { name: /^(Next|See what happened|Explain it)$/ }).first()
    if (await next.isVisible()) await next.click()
    else if (await page.getByRole('radio', { name: 'Steel' }).isVisible()) {
      await page.getByRole('radio', { name: 'Steel' }).check()
      await page.getByRole('button', { name: 'Lock in my prediction' }).click()
    }
  }
  await h1(page, 'Fix the boat')
  await page.getByRole('radio', { name: /^Aluminium/ }).check()
  await page.getByRole('button', { name: 'Add an anode' }).click()
  await expect(page.getByTestId('anode-count')).toHaveText('2 anodes')
  await step(page, 'fix-within-budget')
  await page.getByRole('button', { name: 'Fast-forward 20 years' }).click()
  await expect(page.getByText('The hull made it: 20 years and still sound')).toBeVisible({ timeout: 20_000 })
  await step(page, 'outcome-survived')
  await page.getByRole('button', { name: 'Next' }).click()

  await h1(page, 'The boat is restored')
  await step(page, 'payoff-restored')
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(line).toContainText("Twenty years and the hull's still sound.")
  await step(page, 'success-scene')
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('region', { name: 'Career card: Marine engineer' })).toBeVisible()
  await step(page, 'career-card')

  await page.getByRole('link', { name: 'Back to Explore' }).click()
  await h1(page, 'Explore the town')
  await step(page, 'explore-solved')

  writeFileSync(`${OUT}/results.json`, JSON.stringify({ throttle: THROTTLE, fpsResults, axeResults }, null, 2))
  console.log(`\nCPU throttle ${THROTTLE}×. Frame rates:`)
  for (const f of fpsResults) console.log(`  ${f.label}: ${f.fps} fps, slowest frame ${f.worstFrameMs} ms, ${f.slowFrames} frames over 50 ms`)
  const bad = axeResults.filter((a) => a.violations.length > 0)
  console.log(`axe: ${axeResults.length} screens, ${bad.length} with problems`)
  for (const b of bad) console.log(`  ${b.screen}: ${b.violations.map((v) => `${v.id} (${v.nodes})`).join(', ')}`)
  console.log(`Screenshots and results.json are in ${OUT}`)
})
