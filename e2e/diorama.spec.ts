import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { ORIENTATION_DISMISSED_KEY } from '../src/app/town/firstVisit.ts'
import { expect, test } from './helpers.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const FALLBACK = 'The 3D town model could not load, so the flat map is shown instead.'

/**
 * Opens the town in a desktop viewport, dismisses the first-visit orientation, and
 * switches to the 3D model. Headless browsers may lack WebGL: the app then falls
 * back to the flat map and says so. Returns which town is on screen so each test
 * can assert the diorama behaviour or the honest fallback.
 */
async function openTownModel(page: Page): Promise<'diorama' | 'map'> {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript((key) => localStorage.setItem(key, '1'), ORIENTATION_DISMISSED_KEY)
  await page.goto('#/explore')
  await page.getByRole('button', { name: '3D model' }).click()
  await expect
    .poll(async () => {
      // The shell paints before Three.js arrives; data-ready marks the built scene
      // (and, just before it, the reported geometry/material counts).
      const host = page.getByTestId('town-diorama')
      if ((await host.isVisible().catch(() => false)) && (await host.getAttribute('data-ready').catch(() => null)) !== null) return 'diorama'
      const status = await page.locator('main p[role="status"]').first().innerText().catch(() => '')
      if (status.includes(FALLBACK)) return 'map'
      return 'pending'
    }, { timeout: 20_000 })
    .toMatch(/^(diorama|map)$/)
  return (await page.locator('main').getAttribute('data-town-view')) === 'diorama' ? 'diorama' : 'map'
}

test('the 3D model toggle swaps the flat map for the diorama, or falls back honestly', async ({ page }) => {
  const view = await openTownModel(page)
  if (view === 'map') {
    // No WebGL in this browser: the fallback is announced and the flat map works.
    await expect(page.locator('main p[role="status"]')).toContainText(FALLBACK)
    await expect(page.getByRole('button', { name: '3D model' })).toBeDisabled()
    await expect(page.locator('[data-pan-x]')).toBeVisible()
    return
  }
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('town-diorama').locator('canvas')).toBeVisible()
  // The scene reports its measured compactness on <main> once built (after the lazy
  // Three.js chunk arrives), so poll for the numbers rather than reading them once.
  await expect
    .poll(async () => Number(await page.locator('main').getAttribute('data-town-diorama-geometries')), { timeout: 20_000 })
    .toBeGreaterThan(0)
  const geometries = Number(await page.locator('main').getAttribute('data-town-diorama-geometries'))
  const materials = Number(await page.locator('main').getAttribute('data-town-diorama-materials'))
  const meshes = Number(await page.locator('main').getAttribute('data-town-diorama-meshes'))
  // A04 coast world: buildings merged per finish, vegetation instanced (src/ui/world/world.test.ts).
  expect(geometries).toBeGreaterThan(0)
  expect(geometries).toBeLessThanOrEqual(32)
  expect(materials).toBeGreaterThan(0)
  expect(materials).toBeLessThanOrEqual(12)
  expect(meshes).toBeLessThanOrEqual(40)
})

test('keyboard users can leave the diorama for a mission without the canvas', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser; the flat map journey is covered by town.spec.ts')
  const diorama = page.getByTestId('town-diorama')
  const shipyard = diorama.getByRole('link', { name: /^Shipyard / })
  await expect(shipyard).toBeVisible()
  await shipyard.focus()
  await expect(shipyard).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/mission\/shipyard/)
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible()
})

test('coming-soon places in the diorama announce instead of navigating', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  const diorama = page.getByTestId('town-diorama')
  await diorama.getByRole('button', { name: /^Pier / }).click()
  await expect(page.locator('main p[role="status"]')).toContainText('The pier is coming soon.')
})

test('zoom and reset controls are named buttons', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  const diorama = page.getByTestId('town-diorama')
  for (const name of ['Zoom in', 'Zoom out', 'Reset view']) {
    await expect(diorama.getByRole('button', { name })).toBeVisible()
  }
  await diorama.getByRole('button', { name: 'Zoom in' }).click()
  await diorama.getByRole('button', { name: 'Reset view' }).click()
  await expect(diorama.locator('canvas')).toBeVisible()
})

test('switching back to the flat map keeps the town usable', async ({ page }) => {
  const view = await openTownModel(page)
  await page.getByRole('button', { name: 'Flat map' }).click()
  await expect(page.locator('[data-pan-x]')).toBeVisible()
  await expect(page.getByRole('region', { name: 'The town. Drag or use the arrow keys to look around.' })).toBeVisible()
  // The picked button and the drawing agree: Flat map pressed, 3D model not,
  // and the screen says the flat map (not the diorama) is on show.
  await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
  void view
})

test('on arrival the flat map is the pressed view and the flat town is on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript((key) => localStorage.setItem(key, '1'), ORIENTATION_DISMISSED_KEY)
  await page.goto('#/explore')
  await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
  await expect(page.locator('[data-pan-x]')).toBeVisible()
})

test('the diorama view has no axe violations', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(results.violations, JSON.stringify(results.violations.map((v) => v.id))).toEqual([])
})
