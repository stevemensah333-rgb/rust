import { expect, test, waitForServiceWorker } from './helpers.ts'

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
