import { expect, exploreCreatedAt, test, waitForServiceWorker } from './helpers.ts'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { name: 'Teacher' })).toBeVisible()
})

test('data saves and survives a reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))
  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  // Same record, not a new one made at startup: the save really stuck.
  expect(await exploreCreatedAt(page)).toBe(saved)
})
