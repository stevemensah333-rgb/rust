// Explore page height (fix, 24 Dec 2026): the page must end with its last
// real content. The six-place list's visually hidden labels (.sr-only,
// position: absolute) used to escape the scrolling side panel and stretch
// the document far below the town (550 px of empty scroll at 844×390).
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'

const SIZES: [number, number][] = [
  [1440, 900],
  [1366, 768],
  [1024, 768],
  [844, 390],
  [768, 1024],
  [390, 844],
  [360, 740],
]

async function measure(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector<HTMLElement>('main.th')!
    // The panel's last content: the "this town is a model" caption (V3.2 Task 8), under the tasks link.
    const last = document.querySelector<HTMLElement>('.th-model-caption')!
    const tabs = document.querySelector<HTMLElement>('.shell-places')!
    const tabsFixed = getComputedStyle(tabs).position === 'fixed'
    return {
      layout: main.dataset.layout,
      doc: document.documentElement.scrollHeight,
      vh: window.innerHeight,
      mainBottom: main.getBoundingClientRect().bottom + window.scrollY,
      lastBottom: last.getBoundingClientRect().bottom + window.scrollY,
      tabBar: tabsFixed ? tabs.getBoundingClientRect().height : 0,
    }
  })
}

for (const [width, height] of SIZES) {
  test(`Explore ends with its content at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/#/explore')
    await expect(page.locator('.th-list li')).toHaveCount(6)
    await expect(page.locator('.th-all')).toBeVisible()
    await expect(page.locator('.th-model-caption')).toBeVisible()
    const m = await measure(page)
    // Nothing below the hub: the document ends where the town hub ends (plus
    // the space the fixed phone tab bar covers).
    expect(m.doc).toBeLessThanOrEqual(Math.ceil(m.mainBottom + m.tabBar) + 1)
    if (m.layout === 'side') {
      // Side by side, the hub fills the screen and the page does not scroll
      // (unless the screen is shorter than the hub's 240 px minimum).
      expect(m.doc).toBeLessThanOrEqual(Math.max(m.vh, Math.ceil(m.mainBottom + m.tabBar)) + 1)
      expect(m.mainBottom).toBeLessThanOrEqual(m.vh + 1)
    } else {
      // Stacked, the page may scroll, but only as far as the last content plus
      // the panel's own padding and the tab bar.
      expect(m.doc - (m.lastBottom + m.tabBar)).toBeLessThanOrEqual(40)
    }
  })
}
