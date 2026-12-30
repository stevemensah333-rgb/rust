// Core teacher gate for Exp1/Exp3/Exp4 on a real build, in fresh browser
// contexts: teacher device exports a class pack -> a separate student
// device imports it, opens three labs offline from its assigned
// investigations, exports one results file -> a third fresh
// teacher device (local PIN set, locked, wrong-PIN rejected, unlocked)
// imports the pack and results offline with duplicate/corrupt/newer-file
// checks, then the dashboard must show the imported evidence accurately.
// Chromium-scoped like the other full journeys; the unit/service suites
// carry the same domain derivations on every browser.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, TOWN_VIEW_KEY, test, waitForServiceWorker } from './helpers.ts'
import { plantPart } from './labRun.ts'

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`), `accessibility violations on ${name}`).toEqual([])
}

async function freshPage(context: import('@playwright/test').BrowserContext) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '2d')
    } catch {
      // Storage-blocked fallbacks are covered elsewhere.
    }
  }, TOWN_VIEW_KEY)
  return page
}

/** Wait until the service worker has precached the app shell, then go offline for real. */
async function goOffline(page: import('@playwright/test').Page, context: import('@playwright/test').BrowserContext) {
  await waitForServiceWorker(page)
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          // No controller check: a first load is not controlled until the next navigation,
          // but the precache itself is what offline serving needs.
          const keys = await caches.keys()
          for (const key of keys) {
            const cache = await caches.open(key)
            const urls = (await cache.keys()).map((r) => new URL(r.url))
            if (urls.some((u) => u.origin === location.origin && (u.pathname === '/' || u.pathname.endsWith('/index.html')))) return true
          }
          return false
        }),
      { timeout: 20_000 },
    )
    .toBe(true)
  // The first load is not service-worker controlled, so lazy route chunks
  // fetched later would bypass the precache and fail offline. One online
  // reload makes this page controlled; only then go offline for real.
  await page.reload()
  await waitForServiceWorker(page)
  await context.setOffline(true)
}

const openPart = (page: import('@playwright/test').Page, name: string) => page.getByRole('navigation', { name: 'Teacher pages' }).getByRole('link', { name, exact: true }).click()

async function setTeacherPin(page: import('@playwright/test').Page, pin = '2468') {
  await expect(page.getByRole('heading', { name: 'Set a local teacher PIN' })).toBeVisible()
  await expect(page.getByText(/not account security/)).toBeVisible()
  await page.getByLabel('Four-digit PIN').fill(pin)
  await page.getByLabel('Confirm the PIN').fill(pin)
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
}

function profileFromUrl(url: string): string {
  const profile = new URLSearchParams(new URL(url).hash.split('?')[1] ?? '').get('profile')
  if (!profile) throw new Error(`no profile in ${url}`)
  return profile
}

async function openStudent(page: import('@playwright/test').Page, profileId: string) {
  await page.goto(`/#/student?profile=${encodeURIComponent(profileId)}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
}

/** Opens a lab from the class learner's own Tasks page, in their scope. */
async function openHubLab(page: import('@playwright/test').Page, title: string, heading: string) {
  await page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Tasks' }).click()
  await expect(page).toHaveURL(/#\/tasks\?profile=student%3A/)
  await page.locator('.task-row').filter({ hasText: title }).locator('a.task-go').click()
  await expect(page).toHaveURL(/#\/experiment\/.*profile=student%3A/)
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await expect(page.locator('.voyage-stage')).toHaveAttribute('data-status', 'ready', { timeout: 30_000 })
}

test('teacher core gate: pack -> fresh offline student (Exp1/3/4) -> results -> fresh offline teacher dashboard', async ({ browser, browserName }, testInfo) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium' || testInfo.project.name !== 'pwa-chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')

  const contexts: import('@playwright/test').BrowserContext[] = []
  const newContext = async () => {
    const ctx = await browser.newContext()
    contexts.push(ctx)
    return ctx
  }

  try {
    // --- Teacher device A: PIN, class, exported pack (offline after first load). ---
    const teacherA = await freshPage(await newContext())
    await teacherA.goto('/#/teacher')
    await goOffline(teacherA, teacherA.context())
    testInfo.annotations.push({ type: 'offline', description: 'teacher A offline after precache' })
    await setTeacherPin(teacherA)
    await expect(teacherA.getByRole('heading', { name: 'No classes yet' })).toBeVisible()
    await teacherA.getByRole('button', { name: 'Create a class' }).click()
    await teacherA.getByLabel('Class name').fill('Harbour Year 9')
    await teacherA.getByLabel('Student nicknames or initials').fill('Ama\nKofi')
    await teacherA.getByRole('button', { name: 'Save class' }).click()
    await expect(teacherA.getByRole('status')).toContainText('Harbour Year 9 was saved')
    const [packDownload] = await Promise.all([
      teacherA.waitForEvent('download'),
      teacherA.getByRole('button', { name: 'Save class pack file' }).click(),
    ])
    const packText = readFileSync(await packDownload.path(), 'utf8')
    const packFile = JSON.parse(packText)
    expect(packFile).toMatchObject({ format: 'rust-coast-class-pack', version: 2 })
    expect(packFile.data).toMatchObject({
      name: 'Harbour Year 9',
      nicknames: ['Ama', 'Kofi'],
      experimentIds: ['corrosion-exposure', 'mr-copper-miss-sulfate', 'fruit-juice-objective', 'poly-coat', 'quick-silver', 'silver-pennies'],
    })

    // --- Student device B: fresh profile, imports the pack, works fully offline. ---
    const studentCtx = await newContext()
    const student = await freshPage(studentCtx)
    await student.goto('/#/student')
    await expect(student.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
    await goOffline(student, studentCtx)
    testInfo.annotations.push({ type: 'offline', description: 'student offline after precache' })

    await student.locator('input[type="file"]').first().setInputFiles({ name: 'class-pack.rustcoast', mimeType: 'application/json', buffer: Buffer.from(packText) })
    const pending = student.locator('section[aria-labelledby="student-import-title"]')
    await expect(pending.getByRole('heading', { name: 'Harbour Year 9' })).toBeVisible()
    await pending.getByRole('button', { name: 'Import a class pack' }).click()
    await expect(student.locator('p.coast-status')).toContainText('Class pack loaded. Choose your nickname or initials.')
    await student.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
    await student.getByRole('button', { name: 'Start as this student' }).click()
    await expect(student.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()

    // The pack's six official investigations are listed as assigned.
    await expect(student.getByRole('heading', { name: 'Assigned by your teacher' })).toBeVisible()
    await expect(student.locator('.hub-row[data-experiment]')).toHaveCount(6)
    await student.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Tasks' }).click()
    await expect(student).toHaveURL(/#\/tasks\?profile=student%3A/)
    const profileId = profileFromUrl(student.url())

    // Each lab opens offline as its game, in this learner's scope. The evidence is saved
    // work made by the real reducer (labRun.ts): Exp1 deliberately partial (C04: one liquid
    // plus the explanation is still in progress), Exp3 with one first-try miss, Exp4 with a
    // wrong prediction.
    for (const [title, heading] of [['Corrosion Exposure', 'Experiment 1: Corrosion Exposure'], ['Fruit Juice Objective', 'Experiment 3: Fruit Juice Objective'], ['Poly Coat', 'Experiment 4: Poly Coat']] as const) {
      await openStudent(student, profileId)
      await openHubLab(student, title, heading)
    }
    await plantPart(student, 'class', profileId)

    // Export one results file from the class profile while offline.
    await openStudent(student, profileId)
    const [resultDownload] = await Promise.all([
      student.waitForEvent('download'),
      student.getByRole('button', { name: 'Save results file' }).click(),
    ])
    const resultText = readFileSync(await resultDownload.path(), 'utf8')
    const resultFile = JSON.parse(resultText)
    expect(resultFile).toMatchObject({ format: 'rust-coast-student-results', version: 2 })
    expect(resultFile.data).toMatchObject({ classId: packFile.data.id, nickname: 'Ama' })
    expect(resultFile.data.missions).toBeUndefined()
    const exps = new Map<string, Record<string, unknown>>((resultFile.data.experiments ?? []).map((e: { experimentId: string }) => [e.experimentId, e]))
    expect([...exps.keys()].sort()).toEqual(['corrosion-exposure', 'fruit-juice-objective', 'poly-coat'])
    // C04: one liquid plus the explanation exports as started, not completed (no first-try summary).
    expect(exps.get('corrosion-exposure')).toMatchObject({
      completed: false, predictionGrade: 'correct', predictionChoice: 'peroxideSalt', explanationAttempts: 8,
    })
    expect(exps.get('corrosion-exposure')?.explanationFirstTryAll).toBeUndefined()
    expect(exps.get('corrosion-exposure')?.mastered).toBeUndefined()
    expect(exps.get('corrosion-exposure')?.firstTryMisses).toBeUndefined()
    expect(exps.get('fruit-juice-objective')).toMatchObject({
      completed: true, predictionGrade: 'correct', predictionChoice: 'sample', explanationAttempts: 9, explanationFirstTryAll: false,
      firstTryMisses: ['fruit-juice-why-difference'],
    })
    expect(exps.get('poly-coat')).toMatchObject({
      completed: true, predictionGrade: 'incorrect', predictionChoice: 'water', explanationAttempts: 10, explanationFirstTryAll: true,
    })
    testInfo.annotations.push({ type: 'result file', description: 'Exp1/3/4 evidence exported offline from fresh student context' })

    // --- Teacher device C: fresh context, offline, PIN lock behaviour, duplicate/corrupt/newer checks. ---
    const teacherCtx = await newContext()
    const teacher = await freshPage(teacherCtx)
    await teacher.goto('/#/teacher')
    await goOffline(teacher, teacherCtx)
    testInfo.annotations.push({ type: 'offline', description: 'fresh teacher device offline after precache' })
    await setTeacherPin(teacher, '1357')
    await teacher.getByRole('button', { name: 'Lock teacher tools' }).click()
    await expect(teacher.getByRole('heading', { name: 'Enter the teacher PIN' })).toBeVisible()
    await teacher.getByLabel('Four-digit PIN').fill('0000')
    await teacher.getByRole('button', { name: 'Unlock teacher tools' }).click()
    await expect(teacher.getByRole('alert')).toContainText('That PIN did not match. Try again.')
    await teacher.getByLabel('Four-digit PIN').fill('1357')
    await teacher.getByRole('button', { name: 'Unlock teacher tools' }).click()
    await expect(teacher.getByRole('heading', { name: 'No classes yet' })).toBeVisible()

    const importPack = async (text: string) => {
      await teacher.getByLabel('Select a Rust Coast file').first().setInputFiles({ name: 'class-pack.rustcoast', mimeType: 'application/json', buffer: Buffer.from(text) })
      await expect(teacher.getByRole('heading', { name: 'Check this class pack before loading' })).toBeVisible()
      await teacher.getByRole('button', { name: 'Import a class pack file' }).click()
    }
    await importPack(packText)
    await expect(teacher.getByRole('status')).toContainText('Class pack loaded on this device.')
    await importPack(packText)
    await expect(teacher.getByRole('status')).toContainText('This class pack is already on this device.')

    // Empty dashboard state before results arrive.
    await openPart(teacher, 'Results')
    await expect(teacher.getByText('No results have been imported for this class yet.')).toBeVisible()

    // Lesson plan completeness + print handout (native print stubbed; print CSS emulated).
    await openPart(teacher, 'Lesson plans')
    await teacher.getByText(/Fruit Juice Objective: a potential difference/).click()
    for (const heading of ['Audience and pacing', 'Apparatus overview', 'Virtual sequence', 'Observation and example data', 'Misconceptions to listen for', 'Discussion prompts', 'Quiz and assessment', 'Supervised-lab safety note', 'Source trace']) {
      await expect(teacher.getByRole('heading', { name: heading })).toBeVisible()
    }
    await teacher.evaluate(() => {
      const w = window as unknown as { __rustPrintCalls: number; print: () => void }
      w.__rustPrintCalls = 0
      w.print = () => {
        w.__rustPrintCalls += 1
      }
    })
    await teacher.getByRole('button', { name: 'Print lesson plan' }).click()
    await expect.poll(() => teacher.evaluate(() => (window as unknown as { __rustPrintCalls: number }).__rustPrintCalls)).toBe(1)
    await expect(teacher.locator('.lesson-handout')).toContainText('Learners aged 13–18')
    await teacher.emulateMedia({ media: 'print' })
    await expect(teacher.locator('.lesson-handout')).toBeVisible()
    await expect(teacher.locator('.app-bar')).toBeHidden()
    await teacher.emulateMedia({ media: 'screen' })
    await teacher.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    await expect(teacher.locator('.lesson-handout')).toHaveCount(0)
    testInfo.annotations.push({ type: 'print', description: 'lesson handout portal prints alone under print media emulation' })

    // Corrupted and newer-version result files are rejected without importing.
    await openPart(teacher, 'Results')
    const importResult = async (name: string, text: string) => {
      await teacher.getByLabel('Import student results files').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
    }
    await importResult('broken.rustcoast', '{"nope":true}')
    await expect(teacher.getByRole('alert')).toContainText('This is not a Rust Coast student results file.')
    const newer = JSON.parse(resultText)
    newer.version = 3
    await importResult('newer.rustcoast', JSON.stringify(newer))
    await expect(teacher.getByRole('alert')).toContainText('from a newer version')

    await importResult('student-results.rustcoast', resultText)
    await expect(teacher.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
    await expect(teacher.getByText('Ama sent evidence from 3 labs.')).toBeVisible()
    await teacher.getByRole('button', { name: 'Import results' }).click()
    await expect(teacher.getByRole('status')).toContainText('Student results imported.')
    await importResult('student-results.rustcoast', resultText)
    await expect(teacher.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
    await teacher.getByRole('button', { name: 'Import results' }).click()
    await expect(teacher.getByRole('status')).toContainText('These results have already been imported.')

    // Accurate dashboard: one row per assigned investigation, then the three lab evidence summaries.
    const amaRows = teacher.getByRole('row').filter({ hasText: 'Ama' })
    await expect(amaRows).toHaveCount(6)
    await expect(amaRows.filter({ hasText: 'Corrosion Exposure' })).toContainText('Started')
    await expect(amaRows.filter({ hasText: 'Fruit Juice Objective' })).toContainText('Completed')
    await expect(amaRows.filter({ hasText: 'Poly Coat' })).toContainText('Completed')
    await expect(amaRows.filter({ hasText: 'Silver Pennies' })).toContainText('No result received')
    // A17/C09: missing bench evidence is told apart from wrong answers.
    await expect(amaRows.filter({ hasText: 'Corrosion Exposure' })).toContainText(/Evidence missing: \d+ of \d+ checks done/)
    await expect(amaRows.filter({ hasText: 'Poly Coat' })).toContainText(/Finished/)
    await expect(amaRows.filter({ hasText: 'Silver Pennies' })).toContainText('No results file yet')
    await expect(teacher.getByText(/Results files from 1 of \d+ students\./)).toBeVisible()
    await expect(teacher.getByText('Field Scan notes are optional and stay on each student’s device.', { exact: false })).toBeVisible()
    for (const title of ['Corrosion Exposure', 'Fruit Juice Objective', 'Poly Coat']) {
      await expect(teacher.getByRole('heading', { name: title })).toBeVisible()
      await expect(teacher.getByText(new RegExp(`Ama — ${title}`))).toBeVisible()
    }
    await expect(teacher.getByText(/first prediction: Hydrogen peroxide \+ salt(?! water)/)).toBeVisible()
    await expect(teacher.getByText(/Ama — Corrosion Exposure \(started, not completed/)).toBeVisible()
    await expect(teacher.getByText(/Ama — Poly Coat \(completed in the lab/)).toBeVisible()
    // The wrong first Poly Coat prediction shows in its table row and in the evidence list.
    await expect(amaRows.filter({ hasText: 'Poly Coat' })).toContainText('prediction wrong first try')
    await expect(teacher.getByRole('listitem').filter({ hasText: /Ama — Poly Coat/ })).toContainText('prediction wrong first try')
    await expect(teacher.getByText(/1 explanation item missed first try/)).toBeVisible()
    // The reflection text appears twice (per-learner lab row + evidence list); either proves it carried through.
    await expect(teacher.getByText(/Gate evidence: strong acid bubbled vigorously/).first()).toBeVisible()
    await expectNoAxeViolations(teacher, 'Teacher core gate dashboard')
    testInfo.annotations.push({ type: 'dashboard', description: 'Exp1/3/4 evidence accurate after offline imports; duplicates rejected' })
  } finally {
    for (const ctx of contexts) await ctx.close().catch(() => undefined)
  }
})
