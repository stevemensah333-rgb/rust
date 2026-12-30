import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers.ts'
import { plantPart } from './labRun.ts'

/** Opens one part of the teacher page from its own small nav bar. */
const openPart = (page: import('@playwright/test').Page, name: string) => page.getByRole('navigation', { name: 'Teacher pages' }).getByRole('link', { name, exact: true }).click()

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
  await expectNoAxeViolations(page, 'Teacher classes')
  await openPart(page, 'Results')
  await expect(page).toHaveURL(/#\/teacher\?view=results$/)
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher class dashboard')

  // Honest empty state before any results arrive, and lab previews for planning.
  await expect(page.getByText('No results have been imported for this class yet.')).toBeVisible()
  await openPart(page, 'Labs and answers')
  await expect(page.getByRole('heading', { name: 'Labs and answers' })).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher labs and answers')
  await page.locator('summary', { hasText: 'Corrosion Exposure' }).filter({ hasText: 'Playable lab' }).click()
  // Exact text: the lesson-plan steps quote the same prompt inside a closed <details>.
  await expect(page.getByText('Which container will show the most change by the 15–20-minute look?', { exact: true })).toBeVisible()
  await expect(page.getByText('Hydrogen peroxide + salt', { exact: true })).toBeVisible()

  // Teacher lesson entry: the source-backed Fruit Juice Objective lesson is listed and opens.
  await openPart(page, 'Lesson plans')
  await expect(page.getByRole('heading', { name: 'Lesson plans' })).toBeVisible()
  await page.getByText(/Fruit Juice Objective: a potential difference/).click()
  await expect(page.getByRole('heading', { name: 'Safety notes' })).toBeVisible()
  await expect(page.getByText(/never be reused as ship values/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Standards alignment' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print lesson plan' })).toBeVisible()

  // Back and reload keep the part of the page.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Labs and answers' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Labs and answers' })).toBeVisible()
  await openPart(page, 'Classes')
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

  await page.goto('/#/teacher?view=results')
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
  await page.getByLabel('Import student results files').setInputFiles({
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
  await openPart(page, 'Labs and answers')
  await page.locator('summary', { hasText: 'Mr. Copper and Miss Sulfate' }).filter({ hasText: 'Playable lab' }).click()
  const key = page.locator('[data-answer-key="mr-copper-miss-sulfate"]').first()
  await key.locator('summary').click({ force: true }).catch(() => undefined)
  await expect(key).toContainText('Either order is accepted for')
  await expectNoAxeViolations(page, 'Teacher results dashboard')

  await openPart(page, 'Results')
  await page.getByRole('button', { name: 'View sample dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sample data — not a real class' })).toBeVisible()
  await expect(page.getByText(/Made-up names and results/)).toBeVisible()
  await expect(page.getByText('Results files from 5 of 6 students.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Explanation questions missed on the first try' }).first()).toBeVisible()
  await expectNoAxeViolations(page, 'Teacher sample dashboard')
  await page.getByRole('button', { name: 'Back to results' }).first().click()
  await expect(page.getByRole('heading', { name: 'Class progress' })).toBeVisible()
})

test('a changed class pack updates the student’s class, hints off hides the clue, and many results load at once', async ({ page }) => {
  test.setTimeout(90_000)
  const save = async (name: string) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()])
    return readFileSync(await d.path(), 'utf8')
  }
  const file = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
  // The teacher assigns one lab, then adds a lab and a student, and switches hints off.
  await page.goto('/#/teacher')
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Form 3 East')
  await page.getByLabel('Student nicknames or initials').fill('Ama\nKofi')
  for (const n of [2, 3, 4, 5, 6]) await page.getByRole('checkbox', { name: new RegExp(`^Experiment ${n}:`) }).uncheck()
  await page.getByRole('button', { name: 'Save class' }).click()
  await expect(page.getByRole('status')).toContainText('Form 3 East was saved')
  const first = await save('Save class pack file')
  await page.getByRole('button', { name: 'Change assignments, students and hints' }).click()
  await page.getByRole('checkbox', { name: /^Experiment 5:/ }).check()
  await page.getByLabel(/^Add students/).fill('Yaw')
  await page.getByLabel('Allow hints in this class').uncheck()
  await page.getByRole('button', { name: 'Save class settings' }).click()
  await expect(page.getByRole('status')).toContainText('Save the class pack file again')
  const second = await save('Save class pack file')

  // A student device has the first pack; the second one updates it in place.
  const student = await (await page.context().browser()!.newContext({ baseURL: new URL(page.url()).origin })).newPage()
  await student.goto('/#/student')
  await student.locator('input[type="file"]').first().setInputFiles(file('a.rustcoast', first))
  const review = student.locator('section[aria-labelledby="student-import-title"]')
  await review.getByRole('button', { name: 'Import a class pack' }).click()
  await student.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
  await student.getByRole('button', { name: 'Start as this student' }).click()
  await expect(student.locator('.hub-row[data-experiment]')).toHaveCount(1)
  await student.locator('input[type="file"]').first().setInputFiles(file('b.rustcoast', second))
  await expect(review).toContainText('New investigations: Quick Silver')
  await expect(review).toContainText('New students: Yaw')
  await expect(review).toContainText('Hints will be off.')
  await expectNoAxeViolations(student, 'class update review')
  await review.getByRole('button', { name: 'Import a class pack' }).click()
  await expect(student.locator('p.coast-status')).toContainText('Class updated. Your saved work is still here.')
  await expect(student.locator('.hub-row[data-experiment]')).toHaveCount(2)
  await expect(student.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()
  // The older file is refused, in words.
  await student.locator('input[type="file"]').first().setInputFiles(file('a.rustcoast', first))
  await review.getByRole('button', { name: 'Import a class pack' }).click()
  await expect(student.getByText('This is an older file for this class.', { exact: false })).toBeVisible()
  await review.getByRole('button', { name: 'Cancel' }).click()

  // Two students on this device each save a results file.
  const results: string[] = []
  const profile = await student.getByRole('link', { name: /Quick Silver/ }).first().getAttribute('href')
  for (const name of ['Ama', 'Kofi']) {
    await student.getByLabel('Choose your nickname or initials').selectOption({ label: name })
    if (name === 'Kofi') await student.getByRole('button', { name: 'Start as this student' }).click()
    await expect(student.getByRole('heading', { name: `Welcome back, ${name}` })).toBeVisible()
    const [d] = await Promise.all([student.waitForEvent('download'), student.getByRole('button', { name: 'Save results file' }).click()])
    results.push(readFileSync(await d.path(), 'utf8'))
  }

  // Hints: this class sees none in the game; an independent learner still does.
  const toWire = async () => {
    for (const name of ['Start the last lab', 'Next', 'Go to the bench', /^Put on gloves/, 'Wire the battery']) await student.getByRole('button', { name, exact: typeof name === 'string' }).click()
    await expect(student.getByRole('button', { name: /^Zinc strip: connect/ })).toBeVisible()
  }
  await student.goto(`/${profile!.replace('quick-silver', 'silver-pennies')}`)
  await toWire()
  await expect(student.getByText(/^Hint:/)).toHaveCount(0)
  await student.goto('/#/tasks')
  await expect(student.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await student.goto('/#/experiment/silver-pennies')
  await toWire()
  await expect(student.getByText(/^Hint:/)).toBeVisible()
  await student.context().close()

  // Results: two good files and a wrong one, chosen together.
  await openPart(page, 'Results')
  await page.getByLabel('Import student results files').setInputFiles([file('ama.rustcoast', results[0]!), file('kofi.rustcoast', results[1]!), file('photo.rustcoast', '{"nope":1}')])
  await expect(page.getByText('Ama sent evidence from 0 labs.')).toBeVisible()
  await expect(page.getByText('Kofi sent evidence from 0 labs.')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('photo.rustcoast: This is not a Rust Coast student results file.')
  await expectNoAxeViolations(page, 'several results to import')
  await page.getByRole('button', { name: 'Import results' }).click()
  await expect(page.getByRole('status')).toHaveText('2 students’ results imported.')
  await expect(page.getByText('Results files from 2 of 3 students.', { exact: false })).toBeVisible()
})

test('the teacher nav bar fits a phone and works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/#/teacher')
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
  const nav = page.getByRole('navigation', { name: 'Teacher pages' })
  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Form 3 East')
  await page.getByLabel('Student nicknames or initials').fill('Ama')
  await page.getByRole('button', { name: 'Save class' }).click()
  await page.getByRole('button', { name: 'Change assignments, students and hints' }).click()
  // Nothing sticks out of its card.
  const out = await page.locator('.coast-card').evaluateAll((cards) => cards.flatMap((c) => [...c.querySelectorAll('select, button, textarea, input')].filter((x) => x.getBoundingClientRect().right > c.getBoundingClientRect().right + 1).map((x) => x.outerHTML.slice(0, 80))))
  expect(out).toEqual([])
  await expect(nav.getByRole('link')).toHaveCount(4)
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Classes')
  for (const link of await nav.getByRole('link').all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await nav.getByRole('link', { name: 'Results' }).focus()
  await page.keyboard.press('Enter')
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Results')
  await expect(page.getByText('Results files from 0 of 1 students.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'View sample dashboard' }).click()
  await expect(page.getByText('Results files from 5 of 6 students.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})
