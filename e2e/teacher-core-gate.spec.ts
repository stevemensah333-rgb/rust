// Core teacher gate for Exp1/Exp3/Exp4 on a real build, in fresh browser
// contexts: teacher device exports a class pack -> a separate student
// device imports it, works offline on the forced 2D bench (simulated time,
// no WebGL/canvas dependency), completes the assigned shipyard mission quiz
// steps and all three core labs, exports one results file -> a third fresh
// teacher device (local PIN set, locked, wrong-PIN rejected, unlocked)
// imports the pack and results offline with duplicate/corrupt/newer-file
// checks, then the dashboard must show the imported evidence accurately.
// Chromium-scoped like the other full journeys; the unit/service suites
// carry the same domain derivations on every browser.
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, waitForServiceWorker } from './helpers.ts'
import { finishRemaining } from './labRun.ts'
import { ORIENTATION_DISMISSED_KEY } from '../src/app/town/firstVisit.ts'

const TIER_KEY = 'rust-coast:render-quality:v1'

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`), `accessibility violations on ${name}`).toEqual([])
}

async function freshPage(context: import('@playwright/test').BrowserContext) {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.addInitScript((key) => {
    try {
      localStorage.setItem(key, '1')
    } catch {
      // Storage-blocked fallbacks are covered elsewhere.
    }
  }, ORIENTATION_DISMISSED_KEY)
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

async function setTeacherPin(page: import('@playwright/test').Page, pin = '2468') {
  await expect(page.getByRole('heading', { name: 'Set a local teacher PIN' })).toBeVisible()
  await expect(page.getByText(/not account security/)).toBeVisible()
  await page.getByLabel('Four-digit PIN').fill(pin)
  await page.getByLabel('Confirm the PIN').fill(pin)
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
}

/** The shipyard step saved in IndexedDB for this profile (null until a checkpoint lands). */
async function savedMissionStep(page: import('@playwright/test').Page, profileId: string): Promise<string | null> {
  return page.evaluate(
    (pid) =>
      new Promise<string | null>((resolve) => {
        const open = indexedDB.open('rust-coast')
        open.onerror = () => resolve(null)
        open.onsuccess = () => {
          const idb = open.result
          const done = (v: string | null) => {
            idb.close()
            resolve(v)
          }
          if (!idb.objectStoreNames.contains('progress')) return done(null)
          const all = idb.transaction('progress').objectStore('progress').getAll()
          all.onerror = () => done(null)
          all.onsuccess = () => {
            const rows = all.result as Array<{ profileId?: string; missionId?: string; checkpoint?: { state?: { step?: string } } }>
            const row = rows.find((r) => r.profileId === pid && r.missionId === 'shipyard')
            done(row?.checkpoint?.state?.step ?? null)
          }
        }
      }),
    profileId,
  )
}

function profileFromUrl(url: string): string {
  const profile = new URLSearchParams(new URL(url).hash.split('?')[1] ?? '').get('profile')
  if (!profile) throw new Error(`no profile in ${url}`)
  return profile
}

const fieldset = (page: import('@playwright/test').Page, legend: string) =>
  page.locator('fieldset.labframe-var').filter({ hasText: legend })

async function answerByLabels(page: import('@playwright/test').Page, labels: readonly RegExp[]) {
  for (const label of labels) {
    await page.getByLabel(label).check()
    await page.getByRole('button', { name: 'Check answer' }).click()
  }
}

const EXP1_LABELS: readonly RegExp[] = [
  /Anode, Cathode, Metallic pathway, Electrolyte/,
  /Both on the wool/,
  /salt-water wool turned murky/,
  /Water and salt water show visible rust/,
  /Dissolved salt adds ions/,
  /Bubbles alone do not prove hydrogen/,
  /Keep it as dry as practical/,
  /Conditions affected visible change/,
]

const EXP4_LABELS: readonly RegExp[] = [
  /thin natural aluminium oxide film/,
  /applied plastic coating from making the can/,
  /bare sample in vinegar dulled slightly/,
  /weak acids slowly disturb the oxide film/,
  /amphoteric: strong acid and strong base/,
  /Hydrogen gas, produced as the aluminium itself reacts/,
  /polymer resists those liquids/,
  /Deposited copper metal from the copper sulfate/,
  /pH strength alone does not decide/,
  /intact barrier coating \(and the oxide beneath it\)/,
]

async function openStudent(page: import('@playwright/test').Page, profileId: string) {
  await page.goto(`/#/student?profile=${encodeURIComponent(profileId)}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
}

async function openHubLab(page: import('@playwright/test').Page, title: string, heading: string, bench: 'galvanic' | 'medium' | 'sample') {
  // A03: the six investigations live in Tasks; the shell carries the class learner there.
  await page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Tasks' }).click()
  await expect(page).toHaveURL(/#\/tasks\?profile=student%3A/)
  const card = page.locator('.task-row').filter({ hasText: title })
  await card.locator('a.task-go').click()
  await expect(page).toHaveURL(/#\/experiment\//)
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  if (bench === 'galvanic') {
  // Wait for either bench adapter, then probe what actually rendered so a
  // failure names the route, stored tier and adapter counts, not just a timeout.
  await page
    .waitForFunction(() => document.querySelector('[data-testid="labbench-2d"], [data-testid="labbench-3d"]') !== null, undefined, { timeout: 30_000 })
    .catch(() => undefined)
  const probe = await page.evaluate(() => ({
    hash: location.hash,
    tier: localStorage.getItem('rust-coast:render-quality:v1'),
    bench2d: document.querySelectorAll('[data-testid="labbench-2d"]').length,
    bench3d: document.querySelectorAll('[data-testid="labbench-3d"]').length,
    loading3d: document.querySelectorAll('.labbench-loading').length,
  }))
  if (probe.bench2d !== 1) throw new Error(`expected the forced 2D bench; probe=${JSON.stringify(probe)}`)
  await expect(page.getByTestId('labbench-3d')).toHaveCount(0)
  } else if (bench === 'medium') {
    // Exp1 renders beaker/medium cards, not the galvanic bench adapters.
    await expect(page.locator('[data-medium="peroxideSalt"]')).toBeVisible({ timeout: 30_000 })
  } else {
    // Exp4 renders sample cards, not the galvanic bench adapters.
    await expect(page.locator('[data-sample-card="bare"]')).toBeVisible({ timeout: 30_000 })
  }
}

test('teacher core gate: pack -> fresh offline student (mission quiz + Exp1/3/4) -> results -> fresh offline teacher dashboard', async ({ browser, browserName }, testInfo) => {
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
    expect(packFile).toMatchObject({ format: 'rust-coast-class-pack', version: 1 })
    expect(packFile.data).toMatchObject({ name: 'Harbour Year 9', nicknames: ['Ama', 'Kofi'], missionIds: ['shipyard'] })

    // --- Student device B: fresh profile, imports the pack, works fully offline on 2D. ---
    const studentCtx = await newContext()
    const student = await freshPage(studentCtx)
    await student.addInitScript((key) => localStorage.setItem(key, '2d'), TIER_KEY)
    await student.goto('/#/student')
    await expect(student.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
    await goOffline(student, studentCtx)
    testInfo.annotations.push({ type: 'offline', description: 'student offline after precache; bench forced to labbench-2d' })

    await student.locator('input[type="file"]').first().setInputFiles({ name: 'class-pack.rustcoast', mimeType: 'application/json', buffer: Buffer.from(packText) })
    const pending = student.locator('section[aria-labelledby="student-import-title"]')
    await expect(pending.getByRole('heading', { name: 'Harbour Year 9' })).toBeVisible()
    await pending.getByRole('button', { name: 'Import a class pack' }).click()
    await expect(student.locator('p.coast-status')).toContainText('Class pack loaded. Choose your nickname or initials.')
    await student.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
    await student.getByRole('button', { name: 'Start as this student' }).click()
    await expect(student.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()

    // Assigned mission: predict, run, then the two explain/quiz questions (first one wrong, then right).
    await student.getByRole('link', { name: 'Start The shipyard' }).click()
    await expect(student).toHaveURL(/#\/mission\/shipyard\?profile=student%3A/)
    const profileId = profileFromUrl(student.url())
    await expect(student.getByRole('heading', { level: 1, name: 'Kojo' })).toBeVisible({ timeout: 30_000 })
    // The key listener attaches in the same effect that focuses Next; wait for
    // focus (as in shipyard.spec) or a fast Escape can land before it exists.
    await expect(student.locator('.scene-next')).toBeFocused()
    await student.keyboard.press('Escape')
    await expect(student.getByRole('heading', { level: 1, name: 'Quick tour' })).toBeVisible()
    await student.getByRole('button', { name: 'Skip tutorial' }).click()
    await student.getByRole('button', { name: 'Steel', exact: true }).click()
    await student.getByRole('button', { name: /^Left slot/ }).click()
    await student.getByRole('button', { name: 'Copper', exact: true }).click()
    await student.getByRole('button', { name: /^Right slot/ }).click()
    await student.getByRole('button', { name: 'Clip the wire to the left metal' }).click()
    await student.getByRole('button', { name: 'Clip the wire to the right metal' }).click()
    await student.getByRole('button', { name: 'Next' }).click()
    await student.getByRole('radio', { name: 'Steel' }).check()
    await student.getByRole('button', { name: 'Next' }).click()
    const dial = student.getByRole('slider', { name: 'Time in the water' })
    await dial.focus()
    for (let i = 0; i < 6; i++) await student.keyboard.press('PageUp')
    await student.getByRole('button', { name: 'See what happened' }).click()
    await student.getByRole('button', { name: 'Explain it' }).click()
    await student.getByRole('radio', { name: 'Copper is a stronger metal' }).check()
    await student.getByRole('button', { name: 'Check' }).click()
    await expect(student.getByRole('status').filter({ hasText: 'Look at which metal the electrons left in the drop.' })).toBeVisible()
    await student.getByRole('radio', { name: /^Steel is more active/ }).check()
    await student.getByRole('button', { name: 'Check' }).click()
    await student.getByRole('radio', { name: /^Through the metal wire/ }).check()
    await student.getByRole('button', { name: 'Check' }).click()
    await expect(student.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible()
    // Offline reload resumes the same checkpoint (quiz record included). Wait for the
    // debounced save to land in IndexedDB first, or the reload resumes an older step.
    await expect.poll(() => savedMissionStep(student, profileId), { timeout: 30_000 }).toBe('fix')
    await student.reload()
    await expect(student.getByRole('heading', { level: 1, name: 'Fix the boat' })).toBeVisible({ timeout: 30_000 })

    // Exp1 (deliberately partial, C04): one liquid through the guide's looks, correct
    // prediction, all eight explanations first try — still in progress, because the
    // other three liquids have no evidence. The export and dashboard must say so.
    await openStudent(student, profileId)
    await openHubLab(student, 'Corrosion Exposure', 'Experiment 1: Corrosion Exposure', 'medium')
    await student.locator('[data-medium="peroxideSalt"]').click()
    await student.getByRole('button', { name: 'Continue to prediction' }).click()
    await student.getByLabel('Hydrogen peroxide + salt water', { exact: true }).check()
    await student.getByRole('button', { name: 'Run trial' }).click()
    await student.getByLabel('I could not tell').check()
    await student.getByRole('button', { name: 'Record observation' }).click()
    await student.getByRole('button', { name: 'Move the clock to 5-minute look' }).click()
    await student.getByRole('textbox', { name: /What you noticed at 5 minutes/ }).fill('Gate note: tiny bubbles on the wool')
    await student.getByLabel('Not sure').check()
    await student.getByRole('button', { name: 'Record observation' }).click()
    await student.getByRole('button', { name: 'Move the clock to 15–20-minute look' }).click()
    await student.getByLabel(/Your reflection/).fill('Gate evidence: peroxide and salt darkened the wool.')
    await student.getByRole('button', { name: 'Continue', exact: true }).click()
    await student.getByRole('button', { name: 'Explain your results' }).click()
    await answerByLabels(student, EXP1_LABELS)
    await expect(student.getByRole('heading', { name: 'Experiment complete' })).toHaveCount(0)
    await expect(student.locator('.labframe-requirements')).toContainText('Water')

    // Exp3: magnesium pair, correct prediction, first explanation wrong then right (miss recorded).
    await openStudent(student, profileId)
    await openHubLab(student, 'Fruit Juice Objective', 'Experiment 3: Fruit Juice Objective', 'galvanic')
    await fieldset(student, 'Sample strip').getByLabel(/magnesium/i).check()
    await student.getByLabel(/both meter clips attached/i).check()
    await fieldset(student, 'Lead arrangement').getByLabel(/guide setup/i).check()
    await student.getByRole('button', { name: 'Continue to prediction' }).click()
    await student.getByLabel('The sample strip', { exact: true }).check()
    await student.getByRole('button', { name: 'Run trial' }).click()
    await student.getByLabel(/Your reflection/).fill('Gate evidence: magnesium read highest; glass would give no circuit.')
    await student.getByRole('button', { name: 'Continue', exact: true }).click()
    await student.getByRole('button', { name: 'Explain your results' }).click()
    await student.getByLabel(/juice creates voltage by itself/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await expect(student.getByText(/copper against copper would still read a voltage/)).toBeVisible()
    await student.getByLabel(/different potentials, so a voltage appears/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel(/Electrons travel through the metal wire/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel('From the anode to the cathode.').check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByRole('button', { name: /Move “The anode metal gives up electrons” up/ }).click()
    await student.getByRole('button', { name: /Move “Electrons arrive at the cathode” down/ }).click()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel(/reading changes sign, but the sample strip is still the anode/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel(/No complete circuit — so no meaningful reading/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel(/Essentially no current flows/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await student.getByLabel(/zinc corrodes sacrificially/).check()
    await student.getByRole('button', { name: 'Check answer' }).click()
    await finishRemaining(student, 'fruit-juice-objective', ['al', 'zn', 'fe', 'sn', 'pb', 'glass'])

    // Exp4: bare aluminium in strong acid, wrong first prediction (water), all ten explanations right.
    await openStudent(student, profileId)
    await openHubLab(student, 'Poly Coat', 'Experiment 4: Poly Coat', 'sample')
    await student.locator('[data-sample-card="bare"]').click()
    await student.locator('[data-env="strongAcid"]').click()
    await student.getByRole('button', { name: 'Add 1 day' }).click()
    await student.getByRole('button', { name: 'Continue to prediction' }).click()
    await student.getByLabel('Water', { exact: true }).check()
    await student.getByRole('button', { name: 'Run trial' }).click()
    await student.getByLabel(/Your reflection/).fill('Gate evidence: strong acid bubbled vigorously; bare means no liner.')
    await student.getByRole('button', { name: 'Continue', exact: true }).click()
    await student.getByRole('button', { name: 'Explain your results' }).click()
    await answerByLabels(student, EXP4_LABELS)
    await finishRemaining(student, 'poly-coat', ['water', 'cola', 'vinegar', 'strongBase', 'copperSulfateSalt'])

    // Export one results file from the class profile while offline.
    await openStudent(student, profileId)
    const [resultDownload] = await Promise.all([
      student.waitForEvent('download'),
      student.getByRole('button', { name: 'Save results file' }).click(),
    ])
    const resultText = readFileSync(await resultDownload.path(), 'utf8')
    const resultFile = JSON.parse(resultText)
    expect(resultFile).toMatchObject({ format: 'rust-coast-student-results', version: 1 })
    expect(resultFile.data).toMatchObject({ classId: packFile.data.id, nickname: 'Ama' })
    expect(resultFile.data.missions[0]).toMatchObject({
      missionId: 'shipyard',
      status: 'in-progress',
      predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }],
      quizCompleted: true,
      quizFirstTryAll: false,
      quizFirstTryMisses: ['shipyard-why-steel'],
    })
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
    testInfo.annotations.push({ type: 'result file', description: 'mission quiz + Exp1/3/4 evidence exported offline from fresh student context' })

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
    await expect(teacher.getByText('No results have been imported for this class yet.')).toBeVisible()

    // Lesson plan completeness + print handout (native print stubbed; print CSS emulated).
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
    const importResult = async (name: string, text: string) => {
      await teacher.getByLabel('Import a student results file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
    }
    await importResult('broken.rustcoast', '{"nope":true}')
    await expect(teacher.getByRole('alert')).toContainText('This is not a Rust Coast student results file.')
    const newer = JSON.parse(resultText)
    newer.version = 2
    await importResult('newer.rustcoast', JSON.stringify(newer))
    await expect(teacher.getByRole('alert')).toContainText('from a newer version')

    await importResult('student-results.rustcoast', resultText)
    await expect(teacher.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
    await expect(teacher.getByText('Includes lab evidence from 3 experiments.')).toBeVisible()
    await teacher.getByRole('button', { name: 'Import results' }).click()
    await expect(teacher.getByRole('status')).toContainText('Student results imported.')
    await importResult('student-results.rustcoast', resultText)
    await expect(teacher.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
    await teacher.getByRole('button', { name: 'Import results' }).click()
    await expect(teacher.getByRole('status')).toContainText('These results have already been imported.')

    // Accurate dashboard: mission row, quiz pattern, and all three lab evidence rows/summaries.
    await expect(teacher.getByRole('row').filter({ hasText: 'Ama' })).toContainText('The shipyard')
    await expect(teacher.getByRole('row').filter({ hasText: 'Ama' })).toContainText('1 right of 1')
    await expect(teacher.getByText(/1 completed mission quiz · 0 right first try · 1 needed a retry/)).toBeVisible()
    await expect(teacher.getByText(/Why did the steel corrode and not the copper\?.*missed first try by 1 learner/)).toBeVisible()
    for (const title of ['Corrosion Exposure', 'Fruit Juice Objective', 'Poly Coat']) {
      await expect(teacher.getByRole('heading', { name: title })).toBeVisible()
      await expect(teacher.getByText(new RegExp(`Ama — ${title}`))).toBeVisible()
    }
    await expect(teacher.getByText(/first prediction: Hydrogen peroxide \+ salt water/)).toBeVisible()
    await expect(teacher.getByText(/Ama — Corrosion Exposure \(started, not completed/)).toBeVisible()
    await expect(teacher.getByText(/Ama — Poly Coat \(completed in the lab/)).toBeVisible()
    await expect(teacher.getByText(/prediction wrong first try/)).toBeVisible()
    await expect(teacher.getByText(/1 explanation item missed first try/)).toBeVisible()
    // The reflection text appears twice (per-learner lab row + evidence list); either proves it carried through.
    await expect(teacher.getByText(/Gate evidence: strong acid bubbled vigorously/).first()).toBeVisible()
    await expectNoAxeViolations(teacher, 'Teacher core gate dashboard')
    testInfo.annotations.push({ type: 'dashboard', description: 'mission quiz + Exp1/3/4 evidence accurate after offline imports; duplicates rejected' })
  } finally {
    for (const ctx of contexts) await ctx.close().catch(() => undefined)
  }
})
