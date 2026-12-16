import { expect, seedProgress, test } from './helpers.ts'

for (const [id, name] of [['bridge', 'The bridge'], ['pipeline', 'The pipeline']]) {
  test(`the ${id} route says the mission is being built, with a way back`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This mission is being built. Check back soon.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/')
  })
}

for (const [id, name] of [['pier', 'The pier'], ['market', 'The market']]) {
  test(`the ${id} route says it opens later`, async ({ page }) => {
    await page.goto(`#/mission/${id}`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText('This place opens later in the game.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/')
  })
}

test('the shipyard payoff links back with the restore hand-off', async ({ page }) => {
  await seedProgress(page, {
    id: 'explore:shipyard',
    profileId: 'explore',
    missionId: 'shipyard',
    status: 'solved',
    stars: 2,
    checkpoint: {
      version: 2,
      explainQuestionIds: ['shipyard-why-steel', 'shipyard-electrons'],
      state: {
        missionId: 'shipyard',
        step: 'payoff',
        tutorialDone: true,
        pair: ['Fe', 'Cu'],
        prediction: 'Fe',
        predictionGrade: 'right',
        dialYears: 0,
        explainIndex: 0,
        explainFirstTry: [true, true],
        explainDone: true,
        hint: null,
        fix: { anodes: null, paint: false },
        outcome: { lossUm: 1, level: 0, survives: true, failedAtYears: null, anodesRanOutAtYears: null, cost: 80, withinBudget: true },
        predictions: [{ questionId: 'shipyard-anode', correct: true }],
      },
    },
    predictions: [],
    updatedAt: 1,
    schemaVersion: 1,
  })
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('link', { name: 'Back to Explore' })).toHaveAttribute('href', '#/?restored=shipyard')
})
