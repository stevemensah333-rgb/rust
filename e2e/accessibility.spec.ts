// Accessibility regression tests for the 2026-12-18 audit fixes
// (see docs/accessibility.md):
//  - Exp6 bench SVG: interactive electrodes must not sit inside a
//    role="img" (axe nested-interactive) and their accessible names must
//    include the visible Zn/Cu text (axe label-content-name-mismatch).
//    The electrodes stay keyboard-operable (Enter/Space) like the radios.
//  - Standalone links (lab back-link, town Places/Lab log lists) must be
//    at least 24 CSS px tall (WCAG 2.2 AA target size minimum).
//  - The Exp3 bench must not overflow horizontally at 320 CSS px
//    (WCAG 2.2 AA reflow).
//  - Inline confirmation panels (restore/clear/load/import reviews) keep
//    Tab cycling inside the panel, Escape cancels, and focus returns to
//    the control that opened the panel.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    `accessibility violations on ${name}`,
  ).toEqual([])
}

test('exp6 bench: no axe violations and electrodes work from the keyboard', async ({ page }) => {
  await page.goto('/#/experiment/silver-pennies')
  await expect(page.getByRole('heading', { name: 'Experiment 6: Silver Pennies' })).toBeVisible()
  await expect(page.locator('svg[data-testid="silver-pennies-scene-svg"]')).toBeVisible()

  await expectNoAxeViolations(page, 'Experiment 6 bench')

  // The SVG electrodes are buttons: Enter on the zinc electrode connects
  // the selected lead (positive by default) to the zinc.
  await page.locator('g[data-electrode="zinc"]').focus()
  await page.keyboard.press('Enter')
  const positiveLead = page.locator('fieldset', { has: page.getByRole('radio', { name: 'Positive lead to zinc electrode' }) })
  await expect(positiveLead.getByRole('radio', { name: 'Positive lead to zinc electrode' })).toBeChecked()
})

test('lab back-link is at least 24px tall at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#/experiment/quick-silver')
  await expect(page.locator('.mission-exit a').first()).toBeVisible()
  const box = await page.locator('.mission-exit a').first().boundingBox()
  expect(box, 'back-link box').not.toBeNull()
  expect(box!.height).toBeGreaterThanOrEqual(24)
})

test('town lab-log links are at least 24px tall at 360px once revealed', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/#/explore')
  const first = page.locator('.town-lablog a').first()
  await expect(first).toBeAttached()
  // The lab log is screen-reader-first and reveals itself while it has
  // keyboard focus; measure it in that revealed state.
  await first.focus()
  const heights = await page.locator('.town-lablog a').evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().height)),
  )
  expect(heights.length).toBeGreaterThan(0)
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(24)
})

test('exp3 bench does not overflow horizontally at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/#/experiment/fruit-juice-objective')
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await page.locator('.labbench-stage').waitFor()
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }))
  expect(widths.scroll).toBeLessThanOrEqual(widths.inner + 1)
})

test('restore confirmation traps Tab, Escape cancels, focus returns to the file control', async ({ page }) => {
  await page.goto('/#/data')
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Back up my data' }).click(),
  ])
  const backupText = readFileSync(await download.path(), 'utf8')
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  })

  const replace = page.getByRole('button', { name: 'Replace my data' })
  const cancel = page.getByRole('button', { name: 'Cancel' })
  await expect(replace).toBeVisible()

  // Opening the panel moves focus to its title question; Tab then cycles
  // Replace -> Cancel -> Replace ... never leaving the panel.
  await expect(page.locator('#restore-confirm-title')).toBeFocused()
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab')
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''), {
        message: 'focus stays inside the confirmation',
      })
      .toMatch(/Replace my data|Cancel/)
  }

  // Escape cancels without restoring, and focus returns to the file input.
  await page.keyboard.press('Escape')
  await expect(replace).toBeHidden()
  const focusTag = await page.evaluate(() => {
    const el = document.activeElement
    return el instanceof HTMLInputElement && el.type === 'file' ? 'file-input' : el?.tagName ?? ''
  })
  expect(focusTag).toBe('file-input')
})
