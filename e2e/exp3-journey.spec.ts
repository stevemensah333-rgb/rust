// Experiment 3 end-to-end journey on a real build, from the landing page to
// the teacher's desk: a teacher creates a class (the source of student
// profiles), a student starts from the landing, enters the fruit-juice lab
// directly from the student hub (student profile carried in the route),
// predicts, runs all six guide pairs plus the glass control, a lead
// reversal, the copper true-zero and the disconnected state, records
// evidence (reflection), completes the explanation/assessment, reloads to
// prove resume, exports a .rustcoast student-results file, and a teacher in
// a FRESH browser context imports the class pack and the results (after an
// invalid file is rejected) and inspects the experiment result output.
// The same journey runs with the 2D bench tier and with the 3D tier
// (software WebGL in CI; a 2D fallback is annotated, never silent).
// A separate test proves the mid-flow session survives an offline reload.
// Coverage note: the two full journeys run on Chromium only — the CI job is
// capped at 20 minutes and the same Exp3 science is already covered on
// Firefox/Edge by labframe.spec.ts (six pairs, glass, reversal) and
// classroom.spec.ts; duplicating the long journey per browser timed the job
// out (recorded in docs/progress.md, 2026-12-20 verification).
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, waitForServiceWorker } from './helpers.ts'
import { openSimpleVersion } from './labRun.ts'

const TIER_KEY = 'rust-coast:render-quality:v1'

async function expectNoAxeViolations(page: import('@playwright/test').Page, name: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`), `accessibility violations on ${name}`).toEqual([])
}

/** The fieldset for one apparatus variable, by its legend text. */
const fieldset = (page: import('@playwright/test').Page, legend: string) =>
  page.locator('fieldset.labframe-var').filter({ hasText: legend })

/** One exploratory fruit-cell trial from an empty setup, ending back at an empty setup via Start over. */
async function runTrial(
  page: import('@playwright/test').Page,
  opts: { sample: RegExp; clips: boolean; orientation: RegExp; cell: string | RegExp; roles?: string; announce?: string },
) {
  await fieldset(page, 'Sample strip').getByLabel(opts.sample).check()
  const clipsBox = page.getByLabel(/both meter clips attached/i)
  if (opts.clips) {
    await clipsBox.check()
  } else {
    // An explicit "clips released" (false), not merely unset: check then uncheck.
    await clipsBox.check()
    await clipsBox.uncheck()
  }
  await fieldset(page, 'Lead arrangement').getByLabel(opts.orientation).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByText(/Completed trial: attempt \d+/)).toBeVisible()
  await expect(page.getByRole('cell', { name: opts.cell }).first()).toBeVisible()
  if (opts.roles) await expect(page.getByRole('cell', { name: opts.roles })).toBeVisible()
  if (opts.announce) await expect(page.locator('.labframe-feedback')).toContainText(opts.announce)
  // C04: every trial's evidence is kept; the next trial is a new attempt, not a wipe.
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: /^(Test the next condition|Run another trial)$/ }).click()
  await expect(page.getByText('The bench is empty.')).toBeVisible()
}

async function setTeacherPin(page: import('@playwright/test').Page) {
  await expect(page.getByRole('heading', { name: 'Set a local teacher PIN' })).toBeVisible()
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
}

async function exp3Journey(
  page: import('@playwright/test').Page,
  browser: import('@playwright/test').Browser,
  testInfo: import('@playwright/test').TestInfo,
  tier: '2d' | '3d',
) {
  // --- Landing: the Exp3 catalogue card links straight into the lab. ---
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'The harbour is rusting. Find out why.' })).toBeVisible()
  const landingExp3 = page.locator('.exp-row').filter({ hasText: 'Fruit Juice Objective' })
  await expect(landingExp3.getByRole('link', { name: 'Open the experiment lab' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=landing')

  // --- Teacher: PIN + class (the source of student profiles); keep the class pack. ---
  await page.goto('/#/teacher')
  await setTeacherPin(page)
  await expect(page.getByRole('heading', { name: 'No classes yet' })).toBeVisible()
  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Harbour Year 9')
  await page.getByLabel('Student nicknames or initials').fill('Ama\nKofi')
  await page.getByRole('button', { name: 'Save class' }).click()
  await expect(page.getByRole('status')).toContainText('Harbour Year 9 was saved')
  const [packDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save class pack file' }).click(),
  ])
  const packText = readFileSync(await packDownload.path(), 'utf8')
  expect(JSON.parse(packText).format).toBe('rust-coast-class-pack')

  // --- Student: start a new classroom profile from the hub. ---
  await page.goto('/#/student')
  await page.getByLabel('Choose your nickname or initials').selectOption({ label: 'Ama' })
  await page.getByRole('button', { name: 'Start as this student' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Ama' })).toBeVisible()

  // --- Direct lab entry from Tasks, student profile carried through the shell (A03). ---
  await page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name: 'Tasks' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  await expect(page).toHaveURL(/#\/tasks\?profile=student%3A/)
  const hubExp3 = page.locator('.task-row').filter({ hasText: 'Fruit Juice Objective' })
  const labLink = hubExp3.locator('a.task-go')
  await expect(labLink).toHaveAttribute('href', /profile=student%3A/)
  await labLink.click()
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await expect(page).toHaveURL(/profile=student%3A/)
  await openSimpleVersion(page)
  // The profile param rides in the URL hash (#/experiment/<id>?profile=...), not the query string.
  const profileId = new URLSearchParams(new URL(page.url()).hash.split('?')[1] ?? '').get('profile')
  expect(profileId).toBeTruthy()
  if (tier === '2d') {
    await expect(page.getByTestId('labbench-2d')).toBeVisible()
    await expect(page.getByTestId('labbench-3d')).toHaveCount(0)
    testInfo.annotations.push({ type: 'bench adapter', description: 'labbench-2d (tier forced)' })
  } else {
    const adapter = page.getByTestId('labbench-3d').or(page.getByTestId('labbench-2d'))
    await expect(adapter.first()).toBeVisible({ timeout: 15_000 })
    const is3d = await page.getByTestId('labbench-3d').isVisible().catch(() => false)
    testInfo.annotations.push({ type: 'bench adapter', description: is3d ? 'labbench-3d' : 'labbench-2d (3D fallback)' })
  }

  // --- Trials: reversal, glass control, copper zero, disconnected, then the guide pairs. ---
  // (The pairs come last: the official rule needs all six pairs and the glass
  // control, so the final magnesium trial is the one that completes it.)
  await runTrial(page, {
    sample: /magnesium/i,
    clips: true,
    orientation: /reversed leads/i,
    cell: '-1.8',
    roles: 'magnesium',
    announce: 'Meter reading: -1.8 volts.',
  })
  await runTrial(page, {
    sample: /glass — non-conductive control/i,
    clips: true,
    orientation: /standard setup/i,
    cell: /glass strip does not conduct/i,
    announce: 'No meter reading. The glass strip does not conduct',
  })
  await runTrial(page, {
    sample: /copper/i,
    clips: true,
    orientation: /standard setup/i,
    cell: '0',
    announce: 'Meter reading: 0 volts.',
  })
  await runTrial(page, {
    sample: /magnesium/i,
    clips: false,
    orientation: /standard setup/i,
    cell: /Disconnected — nothing is connected/i,
    announce: 'No meter reading. Disconnected',
  })
  const pairs: { sample: RegExp; cell: string; roles: string }[] = [
    { sample: /aluminium/i, cell: '0.92', roles: 'aluminium' },
    { sample: /zinc/i, cell: '0.82', roles: 'zinc' },
    { sample: /steel \(iron\)/i, cell: '0.55', roles: 'steel' },
    { sample: /tin/i, cell: '0.4', roles: 'tin' },
    { sample: /lead/i, cell: '0.28', roles: 'lead' },
  ]
  for (const c of pairs) {
    await runTrial(page, { ...c, clips: true, orientation: /standard setup/i, announce: 'Meter reading:' })
  }

  // --- Final completing trial + evidence reflection. ---
  await fieldset(page, 'Sample strip').getByLabel(/magnesium/i).check()
  await page.getByLabel(/both meter clips attached/i).check()
  await fieldset(page, 'Lead arrangement').getByLabel(/standard setup/i).check()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.locator('.labframe-feedback')).toContainText('Meter reading: +1.8 volts.')
  await expect(page.getByRole('cell', { name: '1.8' }).first()).toBeVisible()
  await page.getByLabel(/Your reflection/).fill('Magnesium pushed the reading highest; glass gave nothing at all.')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Explain your results' }).click()

  // --- Explain/quiz: evidence recap + optional diagram, then all eight items. ---
  await expect(page.locator('.labframe-recap')).toContainText('1.8 V')
  await expect(page.locator('.labframe-diagram-points')).toContainText(/charge moves through the liquid as ions/i)
  await page.getByRole('button', { name: 'Show the circuit diagram' }).click()
  await expect(page.getByTestId('fruit-cell-diagram-svg')).toBeVisible()
  await page.getByRole('button', { name: 'Hide the circuit diagram' }).click()
  // 1: why-difference (wrong first -> misconception feedback; the retry is recorded)
  await page.getByLabel(/juice creates voltage by itself/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByText(/copper against copper would still read a voltage/)).toBeVisible()
  await page.getByLabel(/different potentials, so a voltage appears/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 2: pathways
  await page.getByLabel(/Electrons travel through the metal wire/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 3: electron flow
  await page.getByLabel('From the anode to the cathode.').check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 4: flow-order sequence
  await page.getByRole('button', { name: /Move “The anode metal gives up electrons” up/ }).click()
  await page.getByRole('button', { name: /Move “Electrons arrive at the cathode” down/ }).click()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 5: lead orientation
  await page.getByLabel(/reading changes sign, but the sample strip is still the anode/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 6: glass control
  await page.getByLabel(/No complete circuit — so no meaningful reading/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 7: open-circuit voltage vs current
  await page.getByLabel(/Essentially no current flows/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  // 8: shipyard transfer
  await page.getByLabel(/zinc corrodes sacrificially/).check()
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  await expect(page.getByText('First prediction: correct against the bench model')).toBeVisible()
  await expectNoAxeViolations(page, 'Exp3 complete screen')

  // --- Exit/reload/resume: the completed checkpoint is durable, reload lands complete. ---
  await expect.poll(async () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      try {
        const keys = await new Promise<string[]>((resolve, reject) => {
          const req = db.transaction('meta', 'readonly').objectStore('meta').getAllKeys()
          req.onsuccess = () => resolve((req.result as string[]).filter((k) => k.includes('fruit-juice-objective')))
          req.onerror = () => reject(req.error)
        })
        if (keys.length === 0) return null
        return await new Promise<string | null>((resolve, reject) => {
          const req = db.transaction('meta', 'readonly').objectStore('meta').get(keys[0]!)
          req.onsuccess = () => resolve((req.result as { value?: { state?: { phase?: string } } } | undefined)?.value?.state?.phase ?? null)
          req.onerror = () => reject(req.error)
        })
      } finally {
        db.close()
      }
    }),
  ).toBe('complete')
  await page.reload()
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()

  // --- Export the student results file; the Exp3 record rides along. ---
  // (Bare /#/student is the profile picker with nobody selected — export
  // would silently no-op. Return via the profile-carrying student URL.)
  await page.goto(`/#/student?profile=${encodeURIComponent(profileId!)}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
  const [resultDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save results file' }).click(),
  ])
  const resultText = readFileSync(await resultDownload.path(), 'utf8')
  const resultFile = JSON.parse(resultText)
  expect(resultFile.format).toBe('rust-coast-student-results')
  const expRecord = (resultFile.data.experiments ?? []).find((e: { experimentId: string }) => e.experimentId === 'fruit-juice-objective')
  expect(expRecord).toMatchObject({ completed: true, predictionGrade: 'correct', explanationFirstTryAll: false })
  expect(expRecord.explanationAttempts).toBeGreaterThanOrEqual(9)

  // --- Fresh context: a new teacher device imports pack + results and inspects output. ---
  const fresh = await browser.newContext()
  try {
    const teacher = await fresh.newPage()
    await teacher.goto('/#/teacher')
    await setTeacherPin(teacher)
    await teacher.getByLabel('Select a Rust Coast file').first().setInputFiles({
      name: 'class-pack.rustcoast',
      mimeType: 'application/json',
      buffer: Buffer.from(packText),
    })
    await expect(teacher.getByRole('heading', { name: 'Check this class pack before loading' })).toBeVisible()
    await teacher.getByRole('button', { name: 'Import a class pack file' }).click()
    await expect(teacher.getByText('Class pack loaded on this device.')).toBeVisible()

    // Invalid results file is rejected with the typed message, nothing imported.
    await teacher.getByLabel('Import a student results file').setInputFiles({
      name: 'not-results.rustcoast',
      mimeType: 'application/json',
      buffer: Buffer.from('{"nope":true}'),
    })
    await expect(teacher.getByRole('alert')).toContainText('This is not a Rust Coast student results file.')

    await teacher.getByLabel('Import a student results file').setInputFiles({
      name: 'student-results.rustcoast',
      mimeType: 'application/json',
      buffer: Buffer.from(resultText),
    })
    await expect(teacher.getByRole('heading', { name: 'Check these results before import' })).toBeVisible()
    await teacher.getByRole('button', { name: 'Import results' }).click()
    await expect(teacher.getByRole('status')).toContainText('Student results imported.')
    await expect(teacher.getByRole('heading', { name: 'Experiment lab' })).toBeVisible()
    await expect(teacher.getByText(/Ama — Fruit Juice Objective/)).toBeVisible()
    await expect(teacher.getByText(/completed in the lab/)).toBeVisible()
    await expect(teacher.getByText(/explanation needed retries/)).toBeVisible()
    await expectNoAxeViolations(teacher, 'Teacher experiment results')
  } finally {
    await fresh.close()
  }
}

test('Exp3 full journey: landing -> profile -> lab -> trials -> explain -> export -> fresh-context teacher import (2D bench)', async ({ page, browser, browserName }, testInfo) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')
  await page.addInitScript((args: string[]) => localStorage.setItem(args[0]!, args[1]!), [TIER_KEY, '2d'])
  await exp3Journey(page, browser, testInfo, '2d')
})

test('Exp3 full journey with the 3D bench tier (software WebGL in CI)', async ({ page, browser, browserName }, testInfo) => {
  test.setTimeout(300_000)
  if (browserName !== 'chromium') test.skip(true, 'full journey is Chromium-scoped; see spec header')
  await page.addInitScript((args: string[]) => localStorage.setItem(args[0]!, args[1]!), [TIER_KEY, 'standard'])
  await exp3Journey(page, browser, testInfo, '3d')
})

test('Exp3 mid-flow apparatus and trial survive an offline reload', async ({ page, context }) => {
  test.setTimeout(120_000)
  await page.goto('#/experiment/fruit-juice-objective')
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await waitForServiceWorker(page)
  await fieldset(page, 'Sample strip').getByLabel(/magnesium/i).check()
  await page.getByLabel(/both meter clips attached/i).check()
  await fieldset(page, 'Lead arrangement').getByLabel(/standard setup/i).check()

  // Autosave is queued async: wait until the checkpoint durably holds the
  // full apparatus, or the offline reload can race the write and lose it.
  await expect.poll(async () =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('rust-coast')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      try {
        return await new Promise<boolean>((resolve, reject) => {
          const req = db.transaction('meta', 'readonly').objectStore('meta').get('experimentSession:explore:fruit-juice-objective')
          req.onsuccess = () => {
            const app = (req.result as { value?: { state?: { apparatus?: Record<string, unknown> } } } | undefined)?.value?.state?.apparatus
            resolve(app?.sampleStrip === 'Mg' && app?.clipsAttached === true && app?.leadOrientation === 'guide')
          }
          req.onerror = () => reject(req.error)
        })
      } finally {
        db.close()
      }
    }),
  ).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await openSimpleVersion(page)
  await expect(page.getByRole('heading', { name: 'Experiment 3: Fruit Juice Objective' })).toBeVisible()
  await expect(fieldset(page, 'Sample strip').getByLabel(/magnesium/i)).toBeChecked()
  await page.getByRole('button', { name: 'Continue to prediction' }).click()
  await page.getByLabel('The sample strip', { exact: true }).check()
  await page.getByRole('button', { name: 'Run trial' }).click()
  await expect(page.getByRole('cell', { name: '1.8' }).first()).toBeVisible()
  await expect(page.locator('.labframe-feedback')).toContainText('Meter reading: +1.8 volts.')
  await context.setOffline(false)
})
