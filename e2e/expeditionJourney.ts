// V3.2 G12: the steps of the whole expedition journey, shared by the PWA
// spec (expedition-journey.spec.ts) and its file:// variant
// (expedition-journey-single.spec.ts). Every step goes through the real UI a
// learner uses: links, buttons, the real lab (completeExp1), the pier
// decision, Field Scan, the Notebook and the landing page's Save progress /
// Load saved progress. No evidence is written behind the app; only the
// flat-view preference is set before load, as helpers.ts does. Assertions read
// what the learner sees: text, roles and the data-* attributes the app
// already exposes.
import AxeBuilder from '@axe-core/playwright'
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test'
import { expect, isAllowedRequest, TOWN_VIEW_KEY } from './helpers.ts'
import { completeExp1 } from './labRun.ts'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

export const STOPS = ['harbour', 'materials-workshop', 'shipyard', 'market', 'restoration-studio', 'plating-facility'] as const

export const pins = (page: Page) => page.locator('main .th-pin')
export const pin = (page: Page, id: string) => page.locator(`main .th-pin[data-location="${id}"]`)
export const selectedCard = (page: Page) => page.locator('.th-selected')
export const town = (page: Page) => page.locator('main.th')
export const notice = (page: Page) => page.getByTestId('achievement-notice')
export const noticeStatus = (page: Page) => notice(page).getByRole('status')
export const expedition = (page: Page) => page.getByTestId('notebook-expedition')
export const shellPlace = (page: Page, name: string) => page.getByRole('navigation', { name: 'Student pages' }).getByRole('link', { name, exact: true })

export async function expectNoAxeViolations(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary, `axe violations at ${where}`).toEqual([])
}

/** The page's achievement check is done and nothing new was announced. */
export async function expectQuiet(page: Page) {
  await expect(notice(page)).toHaveAttribute('data-synced', '')
  await expect(notice(page)).not.toHaveAttribute('data-open', '')
  await expect(noticeStatus(page)).toHaveText('')
}

export async function expectHub(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Explore the town' })).toBeVisible()
  await expect(pins(page)).toHaveCount(6)
}

/**
 * Presses Tab until `target` has keyboard focus, proving it is reachable by
 * keyboard in the page's own focus order. A target earlier in the page than
 * the focused element is reached with Shift+Tab, as a keyboard user would,
 * so the walk never has to wrap past the end of the page (Firefox moves
 * focus into its own toolbar there). Fails if it never gets there.
 */
export async function tabTo(page: Page, target: Locator, max = 120) {
  const before = await target
    .evaluate((el) => {
      const active = document.activeElement
      if (!active || active === document.body) return false
      return Boolean(el.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)
    })
    .catch(() => false)
  const key = before ? 'Shift+Tab' : 'Tab'
  for (let i = 0; i < max; i++) {
    await page.keyboard.press(key)
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
  }
  throw new Error(`${key} never reached ${target}`)
}

/**
 * The town and landing-page view choices a learner would make, as the
 * suite's seedTownView fixture does for its own context: the illustrated map
 * and the 2D landing scene, so the run does not depend on the test
 * browser's WebGL.
 */
export async function chooseFlatViews(target: Page | BrowserContext) {
  await target.addInitScript((key) => {
    try {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, '2d')
      if (localStorage.getItem('rust-coast:landing-view') === null) localStorage.setItem('rust-coast:landing-view', '2d')
    } catch {
      // The app must still render if browser storage is blocked.
    }
  }, TOWN_VIEW_KEY)
}

/**
 * A second, empty browser context: a new device. It gets the same view
 * choices and the same "no request leaves this site" watch as the suite's
 * own context (helpers.ts); call `done()` at the end to check the watch.
 */
export async function freshDevice(browser: Browser, opts: { baseURL?: string; offline?: boolean } = {}) {
  const context = await browser.newContext({ baseURL: opts.baseURL, viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  const serverOrigin = opts.baseURL ? new URL(opts.baseURL).origin : null
  const foreign: string[] = []
  context.on('request', (req) => {
    if (!isAllowedRequest(new URL(req.url()), serverOrigin)) foreign.push(req.url())
  })
  await chooseFlatViews(context)
  if (opts.offline) await context.setOffline(true)
  const page = await context.newPage()
  return {
    context,
    page,
    async done() {
      expect(foreign, 'requests to other sites from the fresh device').toEqual([])
      await context.close()
    },
  }
}

/** Landing → Start investigating → the hub, with stop 1 next and stops 2–6 locked. */
export async function startFromLanding(page: Page, landingUrl: string) {
  await page.goto(landingUrl)
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  await expect(page.locator('[data-storage]')).not.toHaveAttribute('data-storage', 'pending')
  const start = page.getByRole('link', { name: /Start investigating/ })
  await expect(start).toBeVisible()
  await start.click()
  await expectHub(page)
}

export async function expectFreshRoute(page: Page) {
  await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')
  await expect(page.getByTestId('hub-rank')).toHaveText('Rank: Coastal Observer')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'available')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-next', 'true')
  await expect(pin(page, 'harbour').locator('.th-pin-next')).toHaveText('Next stop')
  for (const id of STOPS.slice(1)) await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')
  await expect(page.getByTestId('town-route').locator('[data-walked="true"]')).toHaveCount(0)
  await expect(town(page)).toHaveAttribute('data-town-pier', 'corroded')
  await expectQuiet(page)
}

/**
 * From the hub: open stop 1 from its panel, complete Exp1 through the real
 * lab, check the career card on the complete panel, and walk back to town.
 */
export async function completeStop1(page: Page, opts: { axe: boolean }) {
  await pin(page, 'harbour').click()
  await expect(selectedCard(page)).toHaveAttribute('data-location', 'harbour')
  await selectedCard(page).getByRole('link', { name: 'Start investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 1: Corrosion Exposure' })).toBeVisible()
  await completeExp1(page)

  // The career card the lab hands over: a real, sourced role tied to this lab.
  const career = page.getByRole('region', { name: 'Career card: Corrosion engineer' })
  await expect(career).toBeVisible()
  await expect(career).toContainText('A corrosion engineer checks where corrosion threatens steel')
  await expect(career.getByRole('heading', { name: 'Corrosion engineer' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Try the pier decision' })).toBeVisible()
  if (opts.axe) await expectNoAxeViolations(page, 'Exp1 complete panel with the career card')

  await page.locator('.mission-exit a').click()
  await expectHub(page)
}

/** Stop 2 is open and next, and the rank and achievement are announced. */
export async function expectAfterExp1(page: Page) {
  await expect(notice(page)).toHaveAttribute('data-open', '')
  await expect(noticeStatus(page)).toContainText('Corrosion detective')
  await expect(noticeStatus(page)).toContainText('New rank: Junior Investigator.')
  await expect(page.getByTestId('hub-rank')).toHaveText('Rank: Junior Investigator')
  await expect(page.locator('.th-progress')).toContainText('1 of 6 investigations complete')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'completed')
  await expect(pin(page, 'harbour')).toHaveAccessibleName(/Stop 1 of 6, completed/)
  await expect(pin(page, 'materials-workshop')).toHaveAttribute('data-route-state', 'available')
  await expect(pin(page, 'materials-workshop')).toHaveAttribute('data-next', 'true')
  for (const id of STOPS.slice(2)) await expect(pin(page, id)).toHaveAttribute('data-route-state', 'locked')
  // A leg is walked when the stop it leads into is done (docs/progression-rules.md): stop 2 is not yet, so none is.
  await expect(page.getByTestId('town-route').locator('[data-walked="true"]')).toHaveCount(0)
  // Completing the lab alone changes no structure: the decision does.
  await expect(town(page)).toHaveAttribute('data-town-pier', 'corroded')
}

/** The notice's own link leads to the Notebook: Exp1 has its Completed mark, and Applied is still to do. */
export async function expectMarksAfterExp1(page: Page) {
  await notice(page).getByRole('link', { name: 'See your expedition' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
  const exp1 = expedition(page).locator('.hub-marks-row[data-experiment="corrosion-exposure"]')
  await expect(exp1).toContainText('Completed')
  await expect(exp1).toContainText('Not applied in town yet')
  await expect(expedition(page).locator('ul.hub-achievements [data-achievement="corrosion-detective"]')).toHaveAttribute('data-earned', 'true')
  await expect(expedition(page).getByTestId('notebook-rank')).toHaveText('Rank Junior Investigator')
}

/**
 * From the hub: the harbour panel now offers the pier decision. Decide by
 * keyboard alone (Tab into each radio group, arrow keys to choose, Enter to
 * check): galvanised steel, because zinc is more reactive than steel.
 */
export async function decideForThePier(page: Page, opts: { axe: boolean }) {
  await shellPlace(page, 'Explore').click()
  await expectHub(page)
  await pin(page, 'harbour').click()
  const app = selectedCard(page).locator('.th-app')
  await expect(app).toContainText('Protect the Rusting Pier')
  await app.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await expect(page.getByText('You have completed the Rusting Pier lab.', { exact: false })).toBeVisible()

  const plan = page.getByRole('radio', { name: /Use galvanised steel/ })
  const reason = page.getByRole('radio', { name: /Zinc is more reactive than steel/ })
  await chooseRadioByKeyboard(page, plan)
  await chooseRadioByKeyboard(page, reason)
  await tabTo(page, page.getByRole('button', { name: 'Check my plan' }))
  await page.keyboard.press('Enter')
  const outcome = page.locator('[data-outcome="galvanise"]')
  await expect(outcome).toBeVisible()
  await expect(outcome).toContainText('Applied in town mark')
  if (opts.axe) await expectNoAxeViolations(page, 'pier decision outcome')
  await outcome.getByRole('link', { name: 'Back to the town' }).click()
  await expectHub(page)
}

/** Tabs into the radio group that holds `target`, then moves with the arrow keys until it is checked. */
export async function chooseRadioByKeyboard(page: Page, target: Locator) {
  const name = await target.getAttribute('name')
  const group = page.locator(`input[type="radio"][name="${name}"]`)
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press('Tab')
    const inGroup = await page.evaluate((n) => {
      const el = document.activeElement
      return el instanceof HTMLInputElement && el.type === 'radio' && el.name === n
    }, name)
    if (inGroup) break
  }
  const size = await group.count()
  for (let i = 0; i <= size; i++) {
    if (await target.isChecked()) break
    await page.keyboard.press('ArrowDown')
  }
  await expect(target).toBeChecked()
  await expect(target).toBeFocused()
}

/** Back in town: Harbour protector is announced, the harbour is Mastered and the pier stands on galvanised legs. */
export async function expectTownChanged(page: Page) {
  await expect(noticeStatus(page)).toContainText('Harbour protector')
  await expect(pin(page, 'harbour')).toHaveAttribute('data-route-state', 'mastered')
  await expect(pin(page, 'harbour')).toHaveAccessibleName(/Stop 1 of 6, mastered/)
  await expect(page.locator('.th-progress')).toContainText('1 of 6 investigations complete')
  await expect(town(page)).toHaveAttribute('data-town-pier', 'galvanised')
  await expect(page.getByTestId('town-map').locator('svg g[data-pier]')).toHaveAttribute('data-pier', 'galvanised')
  await pin(page, 'harbour').click()
  await expect(selectedCard(page).getByTestId('town-change')).toHaveText(/pier stands on new galvanised legs/)
  await expect(page.getByText('This town is a model. It does not show a real structure.')).toBeVisible()
}

export const FIELD_NOTE = 'TEST NOTE: orange flakes at the foot of the harbour railing.'

/** Tasks → the optional field task → Field Scan: the learner's own described observation. */
export async function saveFieldObservation(page: Page) {
  await shellPlace(page, 'Tasks').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tasks' })).toBeVisible()
  const row = page.getByRole('region', { name: 'Optional' }).locator('.task-row').filter({ hasText: 'Spot visible corrosion' })
  await row.getByRole('link', { name: /Open Field Scan/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await page.getByLabel('Describe it in your own words').fill(FIELD_NOTE)
  await page.getByLabel('I can see rust or other corrosion').check()
  await page.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(page.getByText('Saved. It counts for “Spot visible corrosion”. It never changes your investigation count.')).toBeFocused()
  await expect(page.locator('.fs-note-row').first()).toContainText(FIELD_NOTE)
}

/** What the learner's expedition looks like on screen, to compare across devices. */
export interface ExpeditionSnapshot {
  rank: string
  progress: string
  route: string[]
  pier: string | null
  marks: string[]
  earned: string[]
  earnedCount: string
  exp1Status: string
  fieldNotes: string[]
}

export async function readExpedition(page: Page): Promise<ExpeditionSnapshot> {
  await shellPlace(page, 'Explore').click()
  await expectHub(page)
  const route: string[] = []
  for (const id of STOPS) {
    route.push(`${id}:${await pin(page, id).getAttribute('data-route-state')}${(await pin(page, id).getAttribute('data-next')) ? ':next' : ''}`)
  }
  const rank = (await page.getByTestId('hub-rank').innerText()).trim()
  const progress = (await page.locator('.th-progress p').first().innerText()).trim()
  const pier = await town(page).getAttribute('data-town-pier')

  await shellPlace(page, 'Notebook').click()
  const block = expedition(page)
  await expect(block.getByTestId('notebook-rank')).toBeVisible()
  const marks = await block.locator('.hub-marks-row').evaluateAll((rows) => rows.map((r) => `${r.getAttribute('data-experiment')}: ${(r as HTMLElement).innerText.replace(/\s+/g, ' ').trim()}`))
  const earned = await block.locator('ul.hub-achievements [data-earned]').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-achievement') ?? ''))
  const earnedCount = (await block.locator('.hub-achievements-count').innerText()).trim()
  const exp1Status = (await page.locator('.hub-notebook-group[data-experiment="corrosion-exposure"] .hub-row-status').innerText()).trim()
  const fieldNotes = await page
    .getByTestId('notebook-field-notes')
    .locator('.hub-evidence-row')
    .evaluateAll((rows) => rows.map((r) => (r as HTMLElement).innerText.replace(/\s+/g, ' ').trim()))
  return { rank, progress, route, pier, marks, earned, earnedCount, exp1Status, fieldNotes }
}

/** The Notebook shows the expedition (rank, both Exp1 marks, achievements) and the evidence (lab entry and field note). */
export async function expectNotebookAfterJourney(page: Page) {
  await shellPlace(page, 'Notebook').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Notebook' })).toBeVisible()
  const block = expedition(page)
  await expect(block.getByRole('heading', { level: 2, name: 'Your expedition' })).toBeVisible()
  await expect(block.getByTestId('notebook-rank')).toHaveText('Rank Junior Investigator')
  await expect(block).toContainText('1 of 6 investigations complete')
  const exp1 = block.locator('.hub-marks-row[data-experiment="corrosion-exposure"]')
  await expect(exp1).toContainText('Completed')
  await expect(exp1).toContainText('Applied in town')
  await expect(exp1).not.toContainText('Not applied')
  const achievements = block.locator('ul.hub-achievements')
  for (const id of ['keen-observer', 'corrosion-detective', 'field-researcher', 'harbour-protector']) {
    await expect(achievements.locator(`[data-achievement="${id}"]`), id).toHaveAttribute('data-earned', 'true')
  }
  // Only the six labs move the rank: one lab done, so the other lab achievements wait.
  for (const id of ['metal-master', 'circuit-explorer']) {
    await expect(achievements.locator(`[data-achievement="${id}"]`), id).not.toHaveAttribute('data-earned', 'true')
  }
  // The evidence: the Exp1 lab page with the learner's own notes, and the field note.
  const entry = page.locator('.hub-notebook-group[data-experiment="corrosion-exposure"]')
  await expect(entry.locator('.hub-row-status')).toContainText('Completed')
  await expect(entry).toContainText('TEST NOTE: the wool after 15 minutes')
  const fieldNote = page.getByTestId('notebook-field-notes').locator('.hub-evidence-row[data-provenance="field-manual"]')
  await expect(fieldNote).toHaveCount(1)
  await expect(fieldNote).toContainText('Spot visible corrosion')
  await expect(fieldNote).toContainText(FIELD_NOTE)
}

/** The landing page (via the wordmark) offers Continue and Save progress; saving downloads a .rustcoast file. */
export async function saveProgressFromLanding(page: Page): Promise<string> {
  await page.getByRole('link', { name: 'Rust Coast' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Continue investigating/ })).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Save progress/ }).first().click()])
  expect(download.suggestedFilename()).toMatch(/^rust-coast-backup-\d{4}-\d{2}-\d{2}\.rustcoast$/)
  const { readFile } = await import('node:fs/promises')
  return readFile((await download.path())!, 'utf8')
}

/** On a fresh device: Load saved progress → preview → Replace → Continue investigating → the hub. */
export async function loadProgressOnLanding(page: Page, landingUrl: string, backup: string) {
  await page.goto(landingUrl)
  await expect(page.getByRole('heading', { level: 1, name: 'A coast under threat. A mystery to uncover.' })).toBeVisible()
  // A new device: nothing saved yet, so the page offers Start, not Continue.
  await expect(page.getByRole('link', { name: /Start investigating/ })).toBeVisible()
  const load = page.getByRole('button', { name: /Load saved progress/ }).first()
  await expect(load).toBeEnabled()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), load.click()])
  await chooser.setFiles({ name: 'my-expedition.rustcoast', mimeType: 'application/json', buffer: Buffer.from(backup) })
  // The preview takes focus and says what the file holds before anything is replaced.
  await expect(page.getByRole('heading', { level: 2, name: 'Load saved progress' })).toBeFocused()
  await expect(page.getByText(/This backup holds/)).toBeVisible()
  await expect(page.getByText(/Profiles: Explorer/)).toBeVisible()
  await page.getByRole('button', { name: 'Replace with this backup' }).click()
  await expect(page.locator('p.landing-status')).toContainText('Your saved progress is loaded.')
  const cont = page.getByRole('link', { name: /Continue investigating/ })
  await expect(cont).toBeVisible()
  await cont.click()
  await expectHub(page)
}
