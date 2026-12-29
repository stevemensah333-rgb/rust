// The performance gate's fallback checks, in a real browser: with WebGL
// unavailable the hub offers only the illustrated map, and when the town
// diorama's context is lost at runtime the map takes over (announced), saved
// evidence survives, and the science (the labs) stays reachable.
// The helpers fixture also fails the test on any cross-origin request.
import { expect, exploreCreatedAt, test } from './helpers.ts'
import { openSimpleVersion } from './labRun.ts'

test('with WebGL unavailable the town stays flat and a lab still opens', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (String(type).includes('webgl')) return null
      return original.call(this, type, ...(rest as []))
    } as typeof HTMLCanvasElement.prototype.getContext
  })

  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  // WebGL missing: no 3D on offer at all, and the whole hub works on the map.
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.locator('[data-town-view]')).toHaveAttribute('data-town-view', 'map')
  await expect(page.getByRole('button', { name: '3D model' })).toHaveCount(0)
  await expect(page.getByTestId('town-map')).toBeVisible()
  await page.locator('main .th-pin[data-location="harbour"]').click()
  await expect(page.locator('.th-selected').getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/corrosion-exposure?from=town')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')

  // The science does not need WebGL: a lab opens on its 2D bench as usual.
  await page.goto('/#/experiment/quick-silver')
  await expect(page.getByRole('heading', { name: 'Experiment 5: Quick Silver' })).toBeVisible()
  await openSimpleVersion(page)
  await expect(page.getByText(/Virtual Quick Silver bench: a tarnished silver item/)).toBeVisible()
})

const FALLBACK = 'flat map is shown instead'

test('losing the town diorama context falls back to the flat map and keeps evidence', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  test.skip((await page.getByRole('button', { name: '3D model' }).count()) === 0, 'No WebGL in this browser: covered by the test above')
  await page.getByRole('button', { name: '3D model' }).click()
  // Headless browsers may lack WebGL (diorama.spec.ts polls the same way):
  // either the scene reports ready, or the honest fallback is announced.
  await expect
    .poll(async () => {
      const host = page.getByTestId('town-diorama')
      if ((await host.isVisible().catch(() => false)) && (await host.getAttribute('data-ready').catch(() => null)) !== null) return 'diorama'
      const status = await page.locator('main p[role="status"]').first().innerText().catch(() => '')
      if (status.includes(FALLBACK)) return 'map'
      return 'pending'
    }, { timeout: 20_000 })
    .toMatch(/^(diorama|map)$/)

  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))

  if ((await page.locator('main').getAttribute('data-town-view')) !== 'diorama') {
    // No WebGL in this browser: the fallback already landed on the flat map
    // (covered above); the lose-context path is exercised where WebGL exists.
    await expect(page.locator('.th-status')).toContainText(FALLBACK)
    expect(await exploreCreatedAt(page)).toBe(saved)
    return
  }

  // Simulate the GPU process dropping the context, as on a weak device.
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.town-diorama-canvas')
    const gl = canvas?.getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  })

  await expect(page.locator('[data-town-view]')).toHaveAttribute('data-town-view', 'map', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Flat map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.th-status')).toContainText('flat map is shown instead')
  await expect(page.locator('main .th-pin')).toHaveCount(6)

  // Evidence retention: the same saved record, before and after the loss.
  expect(await exploreCreatedAt(page)).toBe(saved)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  expect(await exploreCreatedAt(page)).toBe(saved)
})
