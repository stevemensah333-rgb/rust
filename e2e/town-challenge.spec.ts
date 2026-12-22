// The shipyard town challenge end to end on a real build: from Ama's town
// card into the optional decision model (never gated on labs or missions),
// a paint-over-rust plan modelled honestly, a right move with a wrong
// reason sent back to the justification, then the zinc block with the
// reactive-zinc reason completing it. Back in town the shipyard shows its
// anode block and Ama's protected line, while its rust level and mission
// status stay exactly as they were — protection is not restoration.
// Chromium-scoped like the lab journeys; the recorded-result and gating
// logic is covered by domain tests.
import { expect, test } from './helpers.ts'

test('town challenge: paint over rust fails, zinc with its reason protects the shipyard (rust stays)', async ({ page, browserName }) => {
  if (browserName !== 'chromium') test.skip(true, 'town-challenge journey is Chromium-scoped; see spec header')

  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()

  // Ama's card offers the optional challenge; no lab or mission comes first.
  await page.getByRole('link', { name: 'Try the optional shipyard challenge' }).click()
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

  // Back in town: the anode block is drawn, Ama reports protection — and the
  // rust level is unchanged (0.90, the unsolved hull), because the mission
  // is untouched and the challenge never claimed to un-rust anything.
  await page.locator('.challenge-outcome').getByRole('link', { name: 'Back to the town' }).click()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-structure="shipyard"]')).toHaveAttribute('data-level', '0.90')
  await expect(page.locator('[data-structure="shipyard"] [data-part="anode"]')).toBeVisible()
  await expect(page.locator('[data-mentor="shipyardProtected"]')).toBeVisible()
  await expect(page.locator('[data-mentor="shipyardProtected"]')).toContainText('zinc block is wasting')
  await expect(page.getByRole('list', { name: 'Places' })).toContainText('Town challenge protected')
  const lablog = page.locator('nav[aria-label="Town labs and challenges"]')
  await expect(lablog).toContainText('zinc block fitted')
  await expect(lablog.locator('a[href="#/experiment/fruit-juice-objective?from=town"]')).toHaveCount(1)

  // The completion is recorded: reopening the challenge restores its outcome.
  await page.goto('/#/challenge/shipyard-anode')
  await expect(page.locator('[data-outcome="complete"]')).toBeVisible()
  await expect(page.getByText(/protection, not magic/)).toBeVisible()

  // Unknown challenge ids are honest, not invented.
  await page.goto('/#/challenge/nope')
  await expect(page.getByRole('heading', { name: "We couldn't find that town challenge." })).toBeVisible()
})
