// V3.2 G12: the whole expedition on a real build, then the checks around it.
//
// The journey (one learner, start to finish, through the real UI): landing →
// Start investigating → the hub shows stop 1 next → Exp1 completed in the
// real lab (completeExp1) with its career card → stop 2 opens, the rank and
// Corrosion detective are announced and the Notebook shows the marks → the
// pier decision, made by keyboard → the town changes (galvanised legs,
// Mastered, Harbour protector) → a field observation in Field Scan → the
// Notebook shows the expedition and the evidence → Save progress on the
// landing page → Load saved progress on a fresh device (a new browser
// context) → the same rank, marks, achievements, route, town and evidence.
//
// The checks after it load the .rustcoast file that journey saved, through
// the landing page's real Load saved progress button (the path a learner
// takes to move to another device), rather than redoing the 40-step lab:
// offline reload after the first visit, reduced motion and the 2D map. They
// are serial with the journey and skip when it did not run.
//
// The full Exp1 run is Chromium-scoped (Chromium and Edge), like
// exp1-journey and the other Exp1 specs. The checks that need no completed
// lab run on every browser: the teacher assignment override (through the
// real teacher workspace and class learner), ungated direct links, and a
// keyboard-only path including Save progress and Load saved progress.
import { readFile } from 'node:fs/promises'
import { expect, test, waitForServiceWorker } from './helpers.ts'
import {
  completeStop1,
  decideForThePier,
  expectAfterExp1,
  expectFreshRoute,
  expectHub,
  expectMarksAfterExp1,
  expectNoAxeViolations,
  expectNotebookAfterJourney,
  expectQuiet,
  expectTownChanged,
  expedition,
  freshDevice,
  loadProgressOnLanding,
  notice,
  pin,
  readExpedition,
  saveFieldObservation,
  saveProgressFromLanding,
  selectedCard,
  shellPlace,
  startFromLanding,
  STOPS,
  tabTo,
  town,
  type ExpeditionSnapshot,
} from './expeditionJourney.ts'

test.use({ viewport: { width: 1366, height: 768 } })

const runningAnimations = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)

test.describe.serial('the expedition journey, then the same expedition elsewhere', () => {
  // The .rustcoast file the journey saved with Save progress, and what the learner saw before saving it.
  let backup: string | null = null
  let before: ExpeditionSnapshot | null = null

  test('landing to the Notebook, then save and load on a fresh device: the same rank, marks, achievements, route and evidence', async ({ page, browser, baseURL, browserName }) => {
    test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
    test.setTimeout(300_000)

    // Landing → Start investigating → stop 1 is next, stops 2–6 locked.
    await startFromLanding(page, '/')
    await expectFreshRoute(page)
    await expectNoAxeViolations(page, 'hub, fresh learner')

    // Stop 1: Exp1 through the real lab, its career card, then back to town.
    await completeStop1(page, { axe: true })
    await expectAfterExp1(page)
    await expectNoAxeViolations(page, 'hub after Exp1, with the notice')
    await expectMarksAfterExp1(page)
    await expectNoAxeViolations(page, 'Notebook after Exp1')

    // The pier decision, then the town changes.
    await decideForThePier(page, { axe: true })
    await expectTownChanged(page)
    await expectNoAxeViolations(page, 'changed town, harbour selected')

    // A field observation, then the Notebook: the expedition and the evidence.
    await saveFieldObservation(page)
    await expectNoAxeViolations(page, 'Field Scan after saving a note')
    await expectNotebookAfterJourney(page)
    await expect(page.locator('.th-progress, .shell-progress').first()).toContainText('1 of 6 investigations complete')
    await expectNoAxeViolations(page, 'Notebook after the journey')
    before = await readExpedition(page)
    expect(before.rank).toBe('Rank: Junior Investigator')
    expect(before.route).toEqual(['harbour:mastered', 'materials-workshop:available:next', 'shipyard:locked', 'market:locked', 'restoration-studio:locked', 'plating-facility:locked'])
    expect(before.pier).toBe('galvanised')
    // Six of eight: the two still to earn need Exp2 and Exp3.
    expect(before.earned).toEqual(['keen-observer', 'corrosion-detective', 'protection-specialist', 'field-researcher', 'scientific-thinker', 'harbour-protector'])
    expect(before.earnedCount).toBe('· 6 of 8 earned')
    expect(before.marks[0]).toBe('corrosion-exposure: Experiment 1: Corrosion Exposure Completed Applied in town')

    // Save progress on the landing page.
    backup = await saveProgressFromLanding(page)
    await expectNoAxeViolations(page, 'landing with saved progress')

    // A fresh device: load the file, and everything reads the same.
    const device = await freshDevice(browser, { baseURL })
    await loadProgressOnLanding(device.page, '/', backup)
    // News the learner already heard on the first device is not said again here.
    await expectQuiet(device.page)
    await expect(device.page.getByTestId('hub-rank')).toHaveText('Rank: Junior Investigator')
    await expect(pin(device.page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
    await expect(town(device.page)).toHaveAttribute('data-town-pier', 'galvanised')
    await expectNoAxeViolations(device.page, 'restored hub on a fresh device')
    expect(await readExpedition(device.page)).toEqual(before)
    await expectNotebookAfterJourney(device.page)
    // The decision page shows the saved plan.
    await shellPlace(device.page, 'Explore').click()
    await pin(device.page, 'harbour').click()
    await selectedCard(device.page).locator('.th-app').getByRole('link', { name: 'Review your decision' }).click()
    await expect(device.page.locator('[data-outcome="galvanise"]')).toBeVisible()
    await expect(device.page.getByRole('radio', { name: /Use galvanised steel/ })).toBeChecked()
    await device.done()
  })

  test('offline after the first visit: the loaded expedition reloads offline, unchanged', async ({ page, context }) => {
    test.skip(backup === null || before === null, 'needs the file saved by the journey (Chromium only)')
    await page.goto('/')
    await waitForServiceWorker(page)
    await loadProgressOnLanding(page, '/', backup!)

    await context.setOffline(true)
    await page.reload()
    await expectHub(page)
    await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
    expect(await readExpedition(page)).toEqual(before)
    // The lazy pages of the journey open offline from the cache, with the saved work.
    await page.goto('/#/challenge/pier-protection')
    await expect(page.locator('[data-outcome="galvanise"]')).toBeVisible()
    await page.goto('/#/field-scan')
    await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
    await expect(page.locator('.fs-note-row').first()).toContainText('TEST NOTE: orange flakes')
    await page.goto('/#/experiment/corrosion-exposure?from=town')
    await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
  })

  test('reduced motion: the journey screens run no animation, and the pins and notice do not move', async ({ page }) => {
    test.skip(backup === null, 'needs the file saved by the journey (Chromium only)')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await loadProgressOnLanding(page, '/', backup!)
    await expect.poll(() => runningAnimations(page), { message: 'hub' }).toBe(0)
    const pinTransition = await pin(page, 'harbour').evaluate((el) => getComputedStyle(el).transitionDuration)
    expect(pinTransition.split(',').every((d) => parseFloat(d) === 0)).toBe(true)
    const noticeMotion = await notice(page).evaluate((el) => ({ animation: getComputedStyle(el).animationName, transition: getComputedStyle(el).transitionDuration }))
    expect(noticeMotion.animation).toBe('none')
    expect(noticeMotion.transition.split(',').every((d) => parseFloat(d) === 0)).toBe(true)
    for (const [hash, heading] of [
      ['/#/challenge/pier-protection', 'The pier decision'],
      ['/#/field-scan', 'Field Scan'],
      ['/#/student', 'Notebook'],
      ['/#/tasks', 'Tasks'],
      ['/', 'A coast under threat. A mystery to uncover.'],
    ] as const) {
      await page.goto(hash)
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible()
      await expect.poll(() => runningAnimations(page), { message: hash }).toBe(0)
    }
  })

  test('the 2D map draws the same expedition: the route legs, pin shapes, the pier, and words for every state', async ({ page }) => {
    test.skip(backup === null, 'needs the file saved by the journey (Chromium only)')
    await loadProgressOnLanding(page, '/', backup!)
    await expect(page.getByTestId('town-map')).toBeVisible()
    const route = page.getByTestId('town-route')
    await expect(route.locator('[data-leg]')).toHaveCount(5)
    // A leg is walked when the stop it leads into is done; stop 2 is not yet, so all five are
    // still ahead, drawn dashed (the pattern, not only colour, says so).
    await expect(route.locator('[data-walked="false"]')).toHaveCount(5)
    await expect(route.locator('[data-walked="false"] path').first()).toHaveAttribute('stroke-dasharray', /\d/)
    await expect(page.locator('.th-route-key')).toContainText('Route ahead')
    // Pin shapes: a check and a flag for Mastered, the number for the next stop, a lock for the rest.
    await expect(pin(page, 'harbour').locator('[data-glyph="check"]')).toHaveCount(1)
    await expect(pin(page, 'harbour').locator('.th-pin-badge [data-glyph="flag"]')).toHaveCount(1)
    await expect(pin(page, 'materials-workshop').locator('.th-pin-disc')).toHaveText('2')
    for (const id of STOPS.slice(2)) await expect(pin(page, id).locator('.th-pin-badge [data-glyph="lock"]')).toHaveCount(1)
    await expect(page.getByTestId('town-map').locator('svg g[data-pier]')).toHaveAttribute('data-pier', 'galvanised')
    // The list says each state in words too.
    const rows = page.getByRole('region', { name: 'Six investigations' }).getByRole('button')
    await expect(rows.nth(0)).toContainText('Mastered')
    await expect(rows.nth(1)).toContainText('Ready to start')
    await expect(rows.nth(1)).toContainText('Next stop')
    for (let i = 2; i < 6; i++) await expect(rows.nth(i)).toContainText('Locked')
    await expectNoAxeViolations(page, '2D map at 1366×768')
    // A phone gets the same map, with nothing pushed off the side.
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByTestId('town-map')).toBeVisible()
    await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expectNoAxeViolations(page, '2D map at 390×844')
  })
})

test('teacher assignment override: a class learner sees an assigned lab as open, though the route would lock it', async ({ page }) => {
  test.setTimeout(120_000)
  // The teacher makes a class that assigns only Experiment 4, through the real teacher workspace.
  await page.goto('/#/teacher')
  await page.getByLabel('Four-digit PIN').fill('2468')
  await page.getByLabel('Confirm the PIN').fill('2468')
  await page.getByRole('button', { name: 'Set PIN and continue' }).click()
  await page.getByRole('button', { name: 'Create a class' }).click()
  await page.getByLabel('Class name').fill('Harbour Year 8')
  await page.getByLabel('Student nicknames or initials').fill('Esi')
  for (const n of [1, 2, 3, 5, 6]) await page.getByRole('checkbox', { name: new RegExp(`^Experiment ${n}:`) }).uncheck()
  await expect(page.getByRole('checkbox', { name: /^Experiment 4: Poly Coat/ })).toBeChecked()
  await page.getByRole('button', { name: 'Save class' }).click()
  await expect(page.getByRole('status')).toContainText('Harbour Year 8 was saved')

  // The learner starts as herself in the Notebook, then opens her own town.
  await page.goto('/#/student')
  await page.getByLabel('Choose your nickname or initials').selectOption({ label: 'Esi' })
  await page.getByRole('button', { name: 'Start as this student' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back, Esi' })).toBeVisible()
  await shellPlace(page, 'Explore').click()
  await expectHub(page)
  await expect(page).toHaveURL(/#\/explore\?profile=student%3A/)
  // Stop 4 is open (teacher override) though stops 2 and 3 are not done; the unassigned stops keep the route's lock.
  await expect(pin(page, 'market')).toHaveAttribute('data-route-state', 'available')
  await expect(pin(page, 'market')).toHaveAccessibleName(/Stop 4 of 6, ready to start/)
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'available')
  for (const id of ['materials-workshop', 'shipyard', 'restoration-studio', 'plating-facility']) {
    await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')
  }
  await pin(page, 'market').click()
  await expect(selectedCard(page)).not.toContainText('Locked')
  const start = selectedCard(page).getByRole('link', { name: 'Start investigation', exact: true })
  await expect(start).toHaveAttribute('href', /#\/experiment\/poly-coat\?profile=student%3A.*&from=town/)
  await expectNoAxeViolations(page, 'class learner town')
  await start.click()
  await expect(page.getByRole('heading', { name: 'Experiment 4: Poly Coat' })).toBeVisible()

  // The independent learner on the same device still follows the route.
  await page.goto('/#/explore')
  await expectHub(page)
  await expect(pin(page, 'market')).toHaveAttribute('data-route-state', 'locked')
})

test('direct links are never gated: every lab opens straight away, and opening one is not progress', async ({ page }) => {
  await page.goto('/#/explore')
  await expectHub(page)
  for (const id of STOPS.slice(1)) await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')

  const labs = [
    ['corrosion-exposure', 'Experiment 1: Corrosion Exposure'],
    ['mr-copper-miss-sulfate', 'Experiment 2: Mr. Copper and Miss Sulfate'],
    ['fruit-juice-objective', 'Experiment 3: Fruit Juice Objective'],
    ['poly-coat', 'Experiment 4: Poly Coat'],
    ['quick-silver', 'Experiment 5: Quick Silver'],
    ['silver-pennies', 'Experiment 6: Silver Pennies'],
  ] as const
  // A bookmarked or shared link, and each "from" a learner can arrive with.
  for (const [id, heading] of labs) {
    for (const from of ['', '?from=landing', '?from=tasks']) {
      await page.goto(`/#/experiment/${id}${from}`)
      await expect(page.getByRole('heading', { name: heading })).toBeVisible()
      await expect(page.getByText(/Finish stop \d/)).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Continue to prediction' }).first()).toBeVisible()
    }
  }

  // A Field Scan note links to its labs, even ones later on the route.
  await page.goto('/#/field-scan?task=field%3Aprotective-coating')
  await page.getByLabel('I cannot go out: use a curated example').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText(/It counts for “Find a protective coating”/)).toBeVisible()
  await page.getByRole('link', { name: 'Silver Pennies' }).first().click()
  await expect(page.getByRole('heading', { name: 'Experiment 6: Silver Pennies' })).toBeVisible()

  // Opening labs and a curated example change nothing on the route.
  await page.goto('/#/explore')
  await expectHub(page)
  await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-next', 'true')
  for (const id of STOPS.slice(1)) await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')
  await expectQuiet(page)
})

test('keyboard only: landing, a locked stop, the lab, Field Scan, the Notebook, then save and load on a fresh device', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  // Landing → Start investigating.
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  await tabTo(page, page.getByRole('link', { name: /Start investigating/ }))
  await page.keyboard.press('Enter')
  await expectHub(page)

  // A locked stop: select it, hear why, go to stop 1, start it.
  await tabTo(page, pin(page, 'materials-workshop'))
  await page.keyboard.press('Enter')
  await expect(selectedCard(page)).toHaveAttribute('data-route-state', 'locked')
  await expect(selectedCard(page)).toContainText('Finish stop 1, Harbour waterfront, first.')
  await tabTo(page, selectedCard(page).getByRole('button', { name: 'Go to stop 1' }))
  await page.keyboard.press('Enter')
  const start = selectedCard(page).getByRole('link', { name: 'Start investigation' })
  await expect(start).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()

  // Back to town, then Field Scan from the shell.
  await tabTo(page, page.locator('.mission-exit a'))
  await page.keyboard.press('Enter')
  await expectHub(page)
  await tabTo(page, shellPlace(page, 'Field Scan'))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await tabTo(page, page.getByLabel('I can see rust or other corrosion'))
  await page.keyboard.press('Space')
  await expect(page.getByLabel('I can see rust or other corrosion')).toBeChecked()
  await tabTo(page, page.getByLabel('Describe it in your own words'))
  await page.keyboard.type('TEST NOTE: a rusty bolt on the bus stop.')
  await tabTo(page, page.getByRole('button', { name: 'Save to notebook' }))
  await page.keyboard.press('Enter')
  await expect(page.getByText('Saved to your notebook.', { exact: false }).first()).toBeVisible()

  // The Notebook: the field note and Field researcher.
  await tabTo(page, shellPlace(page, 'Notebook'))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
  await expect(expedition(page).locator('ul.hub-achievements [data-achievement="field-researcher"]')).toHaveAttribute('data-earned', 'true')
  await expect(page.getByTestId('notebook-field-notes')).toContainText('TEST NOTE: a rusty bolt on the bus stop.')

  // Save: Your data → Back up my data.
  await tabTo(page, page.getByRole('link', { name: 'Your data' }).first())
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Your data' })).toBeVisible()
  await tabTo(page, page.getByRole('button', { name: 'Back up my data' }))
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
  const backup = await readFile((await download.path())!, 'utf8')

  // Load on a fresh device: Load saved progress → the preview takes focus → Replace → the result takes focus.
  const device = await freshDevice(browser, { baseURL })
  const p2 = device.page
  await p2.goto('/')
  await expect(p2.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  const load = p2.getByRole('button', { name: /Load saved progress/ }).first()
  await expect(load).toBeEnabled()
  await tabTo(p2, load)
  // Enter on the focused button must open the file picker. Headless Edge in
  // CI never reports a picker opened from a key press (a mouse click works,
  // see loadProgressOnLanding), so this proves the keyboard part directly: Enter
  // clicks the hidden file input (its dialog is suppressed), then the file is
  // given to that same input.
  const fileInput = p2.locator('input[type=file][aria-label="Load saved progress"]').first()
  await fileInput.evaluate((input) => {
    input.addEventListener('click', (e) => {
      e.preventDefault()
      input.setAttribute('data-e2e-opened', 'true')
    }, { once: true })
  })
  await p2.keyboard.press('Enter')
  await expect(fileInput).toHaveAttribute('data-e2e-opened', 'true')
  await fileInput.setInputFiles({ name: 'keyboard.rustcoast', mimeType: 'application/json', buffer: Buffer.from(backup) })
  await expect(p2.getByRole('heading', { level: 2, name: 'Load saved progress' })).toBeFocused()
  await tabTo(p2, p2.getByRole('button', { name: 'Replace with this backup' }))
  await p2.keyboard.press('Enter')
  await expect(p2.locator('p.landing-status')).toBeFocused()
  await expect(p2.locator('p.landing-status')).toContainText('Your saved progress is loaded.')
  await tabTo(p2, p2.getByRole('link', { name: /Start investigating|Continue investigating/ }))
  await p2.keyboard.press('Enter')
  await expectHub(p2)
  await tabTo(p2, shellPlace(p2, 'Notebook'))
  await p2.keyboard.press('Enter')
  await expect(expedition(p2).locator('ul.hub-achievements [data-achievement="field-researcher"]')).toHaveAttribute('data-earned', 'true')
  await expect(p2.getByTestId('notebook-field-notes')).toContainText('TEST NOTE: a rusty bolt on the bus stop.')
  await device.done()
})

