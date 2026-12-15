import { expect, test } from '@playwright/test'
import { sameOrigin, trackForeignRequests, waitForServiceWorker } from './helpers.ts'

test('works offline after the first visit', async ({ page, context }) => {
  const foreign = trackForeignRequests(page, sameOrigin)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  expect(foreign).toEqual([])
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  const foreign = trackForeignRequests(fresh, sameOrigin)
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { name: 'Teacher' })).toBeVisible()
  expect(foreign).toEqual([])
})
