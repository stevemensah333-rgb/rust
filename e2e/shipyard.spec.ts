import { expect, test } from '@playwright/test'

test('the shipyard mission keeps its step after a reload', async ({ page }) => {
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('brief')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  const step = await page.getByRole('heading', { level: 1 }).textContent()
  expect(step).not.toBe('brief')
  await page.waitForTimeout(300)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(step!)
})

test('an unknown mission offers a way back', async ({ page }) => {
  await page.goto('#/mission/nope')
  await expect(page.getByText("We couldn't find that mission.")).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toBeVisible()
})
