// The performance gate's fallback checks, in a real browser: with WebGL
// unavailable, and again when the town diorama's context is lost at runtime,
// the flat map takes over (announced), the 3D toggle disables, saved
// evidence survives, and the science (mission screens) stays reachable.
// The helpers fixture also fails the test on any cross-origin request.
import { expect, exploreCreatedAt, test } from './helpers.ts'

test('with WebGL unavailable the town stays flat and the mission still opens', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (String(type).includes('webgl')) return null
      return original.call(this, type, ...(rest as []))
    } as typeof HTMLCanvasElement.prototype.getContext
  })

  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await page.getByRole('button', { name: '3D model' }).click()

  await expect(page.locator('[data-town-view]')).toHaveAttribute('data-town-view', 'map', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: '3D model' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.town-status')).toContainText('flat map is shown instead')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')

  // The science does not need WebGL: the mission (2.5D bench) opens as usual.
  await page.goto('/#/mission/shipyard')
  await expect(page.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible()
  await expect(page.locator('[aria-live="polite"]')).toContainText('My new propeller is copper.')
})

test('losing the town diorama context falls back to the flat map and keeps evidence', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await page.getByRole('button', { name: '3D model' }).click()
  await expect(page.locator('[data-town-view]')).toHaveAttribute('data-town-view', 'diorama', { timeout: 20_000 })
  await expect
    .poll(async () => Number(await page.locator('main').getAttribute('data-town-diorama-geometries')), { timeout: 20_000 })
    .toBeGreaterThan(0)

  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))

  // Simulate the GPU process dropping the context, as on a weak device.
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.town-diorama-canvas')
    const gl = canvas?.getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  })

  await expect(page.locator('[data-town-view]')).toHaveAttribute('data-town-view', 'map', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: '3D model' })).toBeDisabled()
  await expect(page.locator('.town-status')).toContainText('flat map is shown instead')

  // Evidence retention: the same saved record, before and after the loss.
  expect(await exploreCreatedAt(page)).toBe(saved)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  expect(await exploreCreatedAt(page)).toBe(saved)
})
