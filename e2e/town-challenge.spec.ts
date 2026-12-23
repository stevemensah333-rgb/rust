// The shipyard town challenge end to end on a real build: from the town
// hub's shipyard card into the optional decision model (never gated on labs),
// a paint-over-rust plan modelled honestly, a right move with a wrong
// reason sent back to the justification, then the zinc block with the
// reactive-zinc reason completing it. Back in town the shipyard shows the
// decision as done, while Exp3 and the 0 of 6 count stay exactly as they
// were — an optional decision is not an investigation.
// Chromium-scoped like the lab journeys; the recorded-result and gating
// logic is covered by domain tests.
import { readFileSync } from 'node:fs'
import { expect, test } from './helpers.ts'

test('town challenge: paint over rust fails, zinc with its reason protects the shipyard (rust stays)', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'town-challenge journey is Chromium-scoped; see spec header')

  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()

  // The shipyard's card offers the optional challenge; no lab or mission comes first.
  await page.locator('main .th-pin[data-location="shipyard"]').click()
  const app = page.locator('.th-selected .th-app')
  await expect(app).toContainText('Optional')
  await expect(app).toContainText('Not started')
  await app.getByRole('link', { name: 'Open the challenge' }).click()
  await expect(page.getByRole('heading', { name: 'The shipyard challenge' })).toBeVisible()
  await expect(page.getByText(/simplified classroom model of galvanic protection/)).toBeVisible()
  await expect(page.getByText(/No real corrosion rates/)).toBeVisible()

  // Ama's lines are flavour, and skippable without losing the problem.
  await expect(page.getByText(/Kojo/)).toBeVisible()
  await page.getByRole('button', { name: "Skip Ama's lines" }).click()
  await expect(page.locator('.challenge-ama')).toHaveCount(0)
  await expect(page.getByText(/same seawater touches both/)).toBeVisible()
  // The lab is an open door beside the challenge, not a gate in front of it.
  await expect(page.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toBeVisible()

  // Plan 1: paint straight over the rust — the model shows it spreading under the film.
  await page.getByRole('radio', { name: /Paint a thick coating/ }).check()
  await page.getByRole('radio', { name: /seals water away/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="paint-over-rust"]')).toBeVisible()
  await expect(page.getByText(/rust spreading under the painted film/)).toBeVisible()
  await expect(page.locator('[data-diagram="paint-over-rust"]')).toBeVisible()

  // Plan 2: the zinc block, but for the wrong reason — sent back to the justification.
  await page.getByRole('radio', { name: /Bolt a zinc block/ }).check()
  await page.getByRole('radio', { name: /tougher metal/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="right-move-wrong-reason"]')).toBeVisible()
  await expect(page.getByText(/Right move, wrong reason/)).toBeVisible()

  // Plan 3: zinc, because it is more reactive than steel — the pair completes it.
  await page.getByRole('radio', { name: /more reactive than steel/ }).check()
  await page.getByRole('button', { name: 'Check my plan' }).click()
  await expect(page.locator('[data-outcome="complete"]')).toBeVisible()
  await expect(page.getByText(/zinc block slowly corrodes away in place of the steel/)).toBeVisible()
  await expect(page.getByText(/protection, not magic/)).toBeVisible()
  await expect(page.locator('[data-diagram="complete"]')).toBeVisible()

  // Back in town: the decision shows as done, but Exp3 is untouched and the
  // count stays 0 of 6, because the challenge never claimed to be a lab.
  await page.locator('.challenge-outcome').getByRole('link', { name: 'Back to the town' }).click()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('main .th-pin[data-location="shipyard"]')).toHaveAttribute('data-status', 'not-started')
  await expect(app).toContainText('Done')
  await expect(app.getByRole('link', { name: 'Review your decision' })).toHaveAttribute('href', '#/challenge/shipyard-anode')
  await expect(page.locator('.th-selected').getByRole('link', { name: 'Start investigation' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=town')
  await expect(page.locator('.th-progress')).toContainText('0 of 6 investigations complete')

  // The completion is recorded: reopening the challenge restores its outcome.
  await page.goto('/#/challenge/shipyard-anode')
  await expect(page.locator('[data-outcome="complete"]')).toBeVisible()
  await expect(page.getByText(/protection, not magic/)).toBeVisible()

  // Backup v7 carries the decision: back up, clear everything, restore, and it is back.
  await page.goto('/#/data')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Back up my data' }).click(),
  ])
  const backupText = readFileSync(await download.path(), 'utf8')
  expect(JSON.parse(backupText).schemaVersion).toBe(7)
  await page.getByRole('button', { name: 'Clear local data' }).click()
  await page.getByRole('button', { name: 'Clear all data' }).click()
  await expect(page.getByRole('status')).toContainText('Local data cleared')
  await page.goto('/#/challenge/shipyard-anode')
  await expect(page.locator('[data-outcome="complete"]')).toHaveCount(0)
  await page.goto('/#/data')
  await page.getByLabel('Restore from a file').setInputFiles({
    name: 'backup.rustcoast',
    mimeType: 'application/json',
    buffer: Buffer.from(backupText),
  })
  await page.getByRole('button', { name: 'Replace my data' }).click()
  await expect(page.getByRole('status')).toHaveText('Your data is restored.')
  await page.goto('/#/challenge/shipyard-anode')
  await expect(page.locator('[data-outcome="complete"]')).toBeVisible()

  // Unknown challenge ids are honest, not invented.
  await page.goto('/#/challenge/nope')
  await expect(page.getByRole('heading', { name: "We couldn't find that town challenge." })).toBeVisible()
})

test('a class learner’s challenge links to their own lab attempt and back to their own town', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'town-challenge journey is Chromium-scoped; see spec header')
  const profile = 'student:c1:ama'
  const q = encodeURIComponent(profile)
  await page.goto(`/#/challenge/shipyard-anode?profile=${q}`)
  await expect(page.getByRole('heading', { name: 'The shipyard challenge' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toHaveAttribute(
    'href',
    `#/experiment/fruit-juice-objective?profile=${q}&from=challenge`,
  )
  // V3.2: a class learner has their own town hub, so "Back to the town" goes there.
  await expect(page.locator('nav.mission-exit a')).toHaveAttribute('href', `#/explore?profile=${q}`)
  // Explore is unchanged.
  await page.goto('/#/challenge/shipyard-anode')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=challenge')
  await expect(page.locator('nav.mission-exit a')).toHaveAttribute('href', '#/explore')
})
