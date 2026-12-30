import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'
import { plantPart } from './labRun.ts'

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
  await expect(page.getByText('Which container will show the most change by the 15–20-minute look?', { exact: true })).toBeVisible()
  await expect(page.getByText('Hydrogen peroxide + salt', { exact: true })).toBeVisible()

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
  expect(JSON.parse(packText)).toMatchObject({ format: 'rust-coast-class-pack', version: 2 })
  expect(JSON.parse(packText).data.experimentIds).toHaveLength(6)

  await page.goto('/#/student')
  await page.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
  await page.getByRole('button', { name: 'Start as this student' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()
  // The pack assigns the six official investigations (class pack v2); each
  // opens the same official lab in Ama's scope.
  await expect(page.getByRole('heading', { name: 'Assigned by your teacher' })).toBeVisible()
  await expect(page.locator('.hub-row[data-experiment]')).toHaveCount(6)
  await page.getByRole('link', { name: 'Start Quick Silver' }).click()
  await expect(page).toHaveURL(/#\/experiment\/quick-silver\?.*profile=student%3A/)
  await expect(page.getByRole('button', { name: 'Start work' })).toBeVisible()
  await plantPart(page, 'quick-silver-started', new URLSearchParams(page.url().split('?')[1]).get('profile')!)
  await page.getByRole('link', { name: 'Back to your notebook' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()
  await expect(page.locator('.hub-row[data-experiment="quick-silver"]')).toContainText('Started')

  const [resultDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save results file' }).click(),
  ])
  const resultText = readFileSync(await resultDownload.path(), 'utf8')
  const resultFile = JSON.parse(resultText)
  expect(resultFile.format).toBe('rust-coast-student-results')
  expect(resultFile.version).toBe(2)
  expect(resultFile.data.nickname).toBe('Ama')
  expect(resultFile.data.experiments.map((e: { experimentId: string }) => e.experimentId)).toEqual(['quick-silver'])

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
  const amaRows = page.getByRole('row').filter({ hasText: 'Ama' })
  await expect(amaRows).toHaveCount(6)
  await expect(amaRows.filter({ hasText: 'Quick Silver' })).toContainText('Started')
  await expect(amaRows.filter({ hasText: 'Poly Coat' })).toContainText('No result received')
  // A17/C09: an unfinished lab says what evidence is missing, not that answers were wrong.
  await expect(amaRows.filter({ hasText: 'Quick Silver' })).toContainText(/Evidence missing: \d+ of \d+ checks done/)
  await expect(amaRows.filter({ hasText: 'Poly Coat' })).toContainText('No results file yet')
  // The answer key is teacher-only and sits with the lab previews.
  const key = page.locator('[data-answer-key="mr-copper-miss-sulfate"]').first()
  await key.locator('summary').click({ force: true }).catch(() => undefined)
  await expect(key).toContainText('Either order is accepted for')
  await expectNoAxeViolations(page, 'Teacher results dashboard')

  await page.getByRole('button', { name: 'View sample dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sample data — not a real class' })).toBeVisible()
  await expect(page.getByText('This dashboard uses example names and results only.')).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher sample dashboard')
  await page.getByRole('button', { name: 'Back to your classes' }).click()
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
})
