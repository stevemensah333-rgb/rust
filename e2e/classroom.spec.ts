import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((node) => node.target.join(' ')).join(', ')})`), `accessibility violations on ${name}`).toEqual([])
}

test('student and data pages explain their purpose and fit a phone viewport', async ({ page }) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('/#/student')
    await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Start with a class pack' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Import a class pack' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Explore without a class' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expectNoAxeViolations(page, `Student ${viewport.width}px`)

    await page.goto('/#/data')
    await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Saved on this device' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back up my data' })).toBeEnabled()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expectNoAxeViolations(page, `Your data ${viewport.width}px`)
  }
})

test('teacher creates and exports a class, student plays in a separate profile, and teacher imports results', async ({ page }) => {
  await page.goto('/#/teacher')
  await expect(page.getByRole('heading', { name: 'Set a local teacher PIN' })).toBeVisible()
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
  await expect(page.getByRole('heading', { name: 'No classes yet' })).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher PIN setup')

  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Harbour Year 9')
  await page.getByLabel('Student nicknames or initials').fill('Ama\nKofi')
  await page.getByRole('button', { name: 'Save class' }).click()
  await expect(page.getByRole('status')).toContainText('Harbour Year 9 was saved')
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher class dashboard')

  // Honest empty state before any results arrive, and lab previews for planning.
  await expect(page.getByText('No results have been imported for this class yet.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Lab previews' })).toBeVisible()
  await page.locator('summary', { hasText: 'Corrosion Exposure' }).filter({ hasText: 'Complete lab' }).click()
  // Exact text: the lesson-plan steps quote the same prompt inside a closed <details>.
  await expect(page.getByText('Which container will show the most change by 24 hours?', { exact: true })).toBeVisible()
  await expect(page.getByText('Hydrogen peroxide + salt water', { exact: true })).toBeVisible()

  // Teacher lesson entry: the source-backed Fruit Juice Objective lesson is listed and opens.
  await expect(page.getByRole('heading', { name: 'Lesson plans' })).toBeVisible()
  await page.getByText(/Fruit Juice Objective: a potential difference/).click()
  await expect(page.getByRole('heading', { name: 'Safety notes' })).toBeVisible()
  await expect(page.getByText(/never be reused as ship values/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Standards alignment' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print lesson plan' })).toBeVisible()

  const [packDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save class pack file' }).click(),
  ])
  const packText = readFileSync(await packDownload.path(), 'utf8')
  expect(JSON.parse(packText).format).toBe('rust-coast-class-pack')

  await page.goto('/#/student')
  await page.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
  await page.getByRole('button', { name: 'Start as this student' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()
  const missionLink = page.getByRole('link', { name: 'Start The shipyard' })
  await expect(missionLink).toBeVisible()
  await missionLink.click()
  await expect(page).toHaveURL(/#\/mission\/shipyard\?profile=student%3A/)
  await expect(page.getByRole('heading', { name: 'Kojo' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Back to Student' })).toBeVisible()
  await page.getByRole('link', { name: 'Back to Student' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()

  const [resultDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save results file' }).click(),
  ])
  const resultText = readFileSync(await resultDownload.path(), 'utf8')
  const resultFile = JSON.parse(resultText)
  expect(resultFile.format).toBe('rust-coast-student-results')
  expect(resultFile.data.nickname).toBe('Ama')

  await page.goto('/#/teacher')
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
  await page.getByLabel('Import a student results file').setInputFiles({
    name: 'student-results.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.from(resultText),
  })
  await expect(page.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
  await page.getByRole('button', { name: 'Import results' }).click()
  await expect(page.getByRole('status')).toHaveText('Student results imported.')
  await expect(page.getByRole('row').filter({ hasText: 'Ama' })).toContainText('Not started')
  await expectNoAxeViolations(page, 'Teacher results dashboard')

  await page.getByRole('button', { name: 'View sample dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sample data — not a real class' })).toBeVisible()
  await expect(page.getByText('This dashboard uses example names and results only.')).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher sample dashboard')
  await page.getByRole('button', { name: 'Back to your classes' }).click()
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
})
