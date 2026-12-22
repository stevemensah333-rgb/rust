import { expect, test } from './helpers.ts'

test('the style guide is a dev-only page and is not in the built app', async ({ page }) => {
  await page.goto('/styleguide')
  // The preview server falls back to the app itself; the style guide heading must not appear.
  await expect(page.getByRole('heading', { name: /The harbour is rusting/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Rust Coast style guide' })).toHaveCount(0)
  const res = await page.request.get('/styleguide.html')
  expect(await res.text()).not.toContain('src/dev/styleguide')
})
