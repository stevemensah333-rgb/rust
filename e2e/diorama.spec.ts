import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './helpers.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
const FALLBACK = 'The 3D town model could not load, so the flat map is shown instead.'

/**
 * Opens the town hub in a desktop viewport and switches to the 3D model.
 * Headless browsers may lack WebGL: then no 3D button is offered, or the
 * scene fails and the illustrated map takes over and says so. Returns which
 * town is on screen so each test can assert the diorama or the honest map.
 */
async function openTownModel(page: Page): Promise<'diorama' | 'map'> {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/explore')
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  const button = page.getByRole('button', { name: '3D model' })
  if ((await button.count()) === 0) return 'map'
  await button.click()
  await expect
    .poll(async () => {
      const host = page.getByTestId('town-diorama')
      if ((await host.isVisible().catch(() => false)) && (await host.getAttribute('data-ready').catch(() => null)) !== null) return 'diorama'
      const status = await page.locator('main p[role="status"]').first().innerText().catch(() => '')
      if (status.includes(FALLBACK)) return 'map'
      return 'pending'
    }, { timeout: 20_000 })
    .toMatch(/^(diorama|map)$/)
  return (await page.locator('main').getAttribute('data-town-view')) === 'diorama' ? 'diorama' : 'map'
}

test('the 3D model shows the coast world compactly, or falls back honestly', async ({ page }) => {
  const view = await openTownModel(page)
  if (view === 'map') {
    await expect(page.getByTestId('town-map')).toBeVisible()
    return
  }
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('town-diorama').locator('canvas')).toBeVisible()
  await expect
    .poll(async () => Number(await page.locator('main').getAttribute('data-town-diorama-geometries')), { timeout: 20_000 })
    .toBeGreaterThan(0)
  const geometries = Number(await page.locator('main').getAttribute('data-town-diorama-geometries'))
  const materials = Number(await page.locator('main').getAttribute('data-town-diorama-materials'))
  const meshes = Number(await page.locator('main').getAttribute('data-town-diorama-meshes'))
  // A04 coast world: buildings merged per finish, vegetation instanced (src/ui/world/world.test.ts).
  expect(geometries).toBeLessThanOrEqual(32)
  expect(materials).toBeGreaterThan(0)
  expect(materials).toBeLessThanOrEqual(12)
  expect(meshes).toBeLessThanOrEqual(40)
})

test('the 3D town has the same six pins, and they select places like the map', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser; the map journey is covered by town.spec.ts')
  const diorama = page.getByTestId('town-diorama')
  const pins = diorama.locator('.th-pin')
  await expect(pins).toHaveCount(6)
  await expect(pins.nth(0)).toHaveAttribute('data-location', 'harbour')
  await expect(pins.nth(5)).toHaveAttribute('data-location', 'plating-facility')
  const workshop = diorama.locator('.th-pin[data-location="materials-workshop"]')
  await workshop.focus()
  await page.keyboard.press('Enter')
  await expect(workshop).toHaveAttribute('aria-pressed', 'true')
  const go = page.locator('.th-selected').getByRole('link', { name: 'Start investigation' })
  await expect(go).toHaveAttribute('href', '#/experiment/mr-copper-miss-sulfate?from=town')
  await go.click()
  await expect(page.getByRole('heading', { name: 'Experiment 2: Mr. Copper and Miss Sulfate' })).toBeVisible()
})

test('the 3D town measures its own frame time once it opens', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  await expect.poll(async () => page.locator('main').getAttribute('data-town-ready-ms'), { timeout: 30_000 }).not.toBeNull()
  // A learner's own choice of 3D is kept even when the device is slow.
  await expect(page.locator('main')).toHaveAttribute('data-town-view', 'diorama')
})

test('zoom and reset controls are named buttons', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  const diorama = page.getByTestId('town-diorama')
  for (const name of ['Zoom in', 'Zoom out', 'Show the whole town']) {
    await expect(diorama.getByRole('button', { name })).toBeVisible()
  }
  await diorama.getByRole('button', { name: 'Zoom in' }).click()
  await diorama.getByRole('button', { name: 'Show the whole town' }).click()
  await expect(diorama.locator('canvas')).toBeVisible()
})

test('picking a place in the list while in 3D keeps the 3D view and selects it', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  await page.getByRole('region', { name: 'Six investigations' }).getByRole('button', { name: /Market/ }).click()
  await expect(page.getByTestId('town-diorama').locator('.th-pin[data-location="market"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('main')).toHaveAttribute('data-town-view', 'diorama')
})

test('switching back to the map keeps the selection and the town usable', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  await page.getByTestId('town-diorama').locator('.th-pin[data-location="shipyard"]').click()
  await page.getByRole('button', { name: 'Flat map' }).click()
  await expect(page.locator('main')).toHaveAttribute('data-town-view', 'map')
  await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '3D model' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('town-map').locator('.th-pin[data-location="shipyard"]')).toHaveAttribute('aria-pressed', 'true')
})

test('the diorama view has no axe violations', async ({ page }) => {
  const view = await openTownModel(page)
  test.skip(view === 'map', 'WebGL unavailable in this browser')
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(results.violations, JSON.stringify(results.violations.map((v) => v.id))).toEqual([])
})
