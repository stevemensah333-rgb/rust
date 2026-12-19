import AxeBuilder from '@axe-core/playwright'
import { expect, seedProgress, test } from './helpers.ts'

// A saved shipyard run at the observe step: steel+copper coupled, prediction recorded
// (steel), dial at 8 years. The checkpoint is the exact shape fromCheckpoint accepts.
const observedState = {
  missionId: 'shipyard',
  step: 'observe',
  tutorialDone: true,
  pair: ['Fe', 'Cu'],
  prediction: 'Fe',
  predictionGrade: 'right',
  dialYears: 8,
  explainIndex: 0,
  explainFirstTry: [true, true],
  explainDone: false,
  hint: null,
  fix: { anodes: null, paint: false },
  outcome: null,
  predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }],
  reflection: '',
}

const observedRecord = {
  id: 'explore:shipyard',
  profileId: 'explore',
  missionId: 'shipyard',
  status: 'in-progress',
  stars: 0,
  checkpoint: {
    version: 2,
    explainQuestionIds: ['shipyard-why-steel', 'shipyard-electrons'],
    state: observedState,
  },
  predictions: observedState.predictions,
  updatedAt: 5,
  schemaVersion: 2,
}

test('the notebook page shows the saved run: prediction, conditions with sources, observations, explanations', async ({ page }) => {
  await seedProgress(page, observedRecord)
  await page.goto('#/notebook/shipyard')

  await expect(page.getByRole('heading', { level: 1, name: 'The shipyard' })).toBeVisible()
  await expect(page.getByText('Observed', { exact: true })).toBeVisible()

  // Prediction: the durable record, with its verdict in words.
  await expect(page.getByText(/You answered steel/)).toBeVisible()
  await expect(page.getByText(/Correct/)).toBeVisible()
  await expect(page.getByText('Which metal will corrode?')).toBeVisible()

  // Conditions: the pair, the environment, the temperature as a flagged model reference.
  await expect(page.getByText('steel + copper')).toBeVisible()
  await expect(page.getByText(/25 °C/)).toBeVisible()
  await expect(page.getByText(/Model reference value/)).toBeVisible()
  await expect(page.getByText('8 years')).toBeVisible()

  // Observations from the bench the learner actually ran.
  await expect(page.getByText(/corroded first/)).toBeVisible()
  await expect(page.getByText(/The steel strip/)).toBeVisible()

  // Explanations not yet answered, honestly labelled.
  await expect(page.getByText('Why did the steel corrode and not the copper?')).toBeVisible()
  await expect(page.getByText('Not yet').first()).toBeVisible()

  // Back to the bench, and the explicit backup.
  await expect(page.getByRole('link', { name: 'Back to the bench' })).toHaveAttribute('href', '#/mission/shipyard')
})

test('a reflection saved on the notebook page is still there after a reload, and the backup downloads', async ({ page }) => {
  await seedProgress(page, observedRecord)
  await page.goto('#/notebook/shipyard')

  const box = page.getByRole('textbox', { name: 'Reflection' })
  await box.fill('Steel went first, just as I predicted.')
  await page.getByRole('button', { name: 'Save reflection' }).click()
  await expect(page.getByText(/Reflection saved/)).toBeVisible()

  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Reflection' })).toHaveValue('Steel went first, just as I predicted.')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: /Save a backup file/ }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.rustcoast$/)
})

test('an untouched notebook is honestly empty: no invented trials or observations', async ({ page }) => {
  await page.goto('#/notebook/shipyard')
  await expect(page.getByRole('heading', { level: 1, name: 'The shipyard' })).toBeVisible()
  await expect(page.getByText('No prediction recorded yet.')).toBeVisible()
  await expect(page.getByText(/No trial set up yet/)).toBeVisible()
  await expect(page.getByText(/Nothing observed yet/)).toBeVisible()
  await expect(page.locator('.notebook').getByText(/°C/)).toHaveCount(0)
  await expect(page.locator('.notebook').getByText(/corroded first/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Back to the bench' })).toHaveAttribute('href', '#/mission/shipyard')
})

test('the hub notebook section links into the investigation’s notebook page', async ({ page }) => {
  await seedProgress(page, observedRecord)
  await page.goto('#/student')
  const open = page.getByRole('link', { name: 'Open notebook' })
  await expect(open).toHaveAttribute('href', '#/notebook/shipyard')
  await open.click()
  await expect(page.getByRole('heading', { level: 1, name: 'The shipyard' })).toBeVisible()
  await expect(page.getByText(/You answered steel/)).toBeVisible()
})

test('changing presentation (wide panel ↔ phone tabs) loses no journal content, including a draft reflection', async ({ page }) => {
  await seedProgress(page, observedRecord)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('heading', { name: 'What happened' })).toBeVisible()

  const panel = page.locator('.notebook-panel')
  await expect(panel).toBeVisible()
  await expect(panel.getByText(/You answered steel/)).toBeVisible()
  await panel.getByRole('textbox', { name: 'Reflection' }).fill('Draft written at desktop width')

  // Phone width: the same journal lives behind the Notebook tab.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Notebook' })).toBeVisible()
  await page.getByRole('button', { name: 'Notebook' }).click()
  await expect(panel.getByText(/You answered steel/)).toBeVisible()
  await expect(panel.getByText(/corroded first/)).toBeVisible()
  await expect(panel.getByRole('textbox', { name: 'Reflection' })).toHaveValue('Draft written at desktop width')

  await page.getByRole('button', { name: 'Bench' }).click()
  await expect(page.getByRole('heading', { name: 'What happened' })).toBeVisible()

  // Back to wide: panel again, draft intact.
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(panel).toBeVisible()
  await expect(panel.getByRole('textbox', { name: 'Reflection' })).toHaveValue('Draft written at desktop width')
})

test('no axe violations on the notebook page at desktop and phone sizes', async ({ page }) => {
  await seedProgress(page, observedRecord)
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('#/notebook/shipyard')
    await expect(page.getByRole('heading', { level: 1, name: 'The shipyard' })).toBeVisible()
    await page.waitForTimeout(300)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), { timeout: 10_000 })
      .toBe(true)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} :: ${n.failureSummary ?? ''}`).join(' | ')}`),
      `accessibility violations at ${viewport.width}px`,
    ).toEqual([])
  }
})



test('DIAGNOSTIC3 focus scopes', async ({ page }) => {
  const setupState = {
    ...observedState,
    step: 'setup',
    pair: null,
    prediction: null,
    predictionGrade: null,
    dialYears: 0,
    predictions: [],
  }
  await seedProgress(page, {
    ...observedRecord,
    checkpoint: { version: 2, explainQuestionIds: ['shipyard-why-steel', 'shipyard-electrons'], state: setupState },
    predictions: [],
  })
  await page.goto('#/mission/shipyard')
  await expect(page.getByRole('heading', { name: 'Lab bench' })).toBeVisible()

  const describe = () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (!el) return '(none)'
      const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 20) ?? ''
      return `${el.tagName.toLowerCase()}|${label}|${String(el.className).slice(0, 22)}`
    })
  const cycle = async (n: number) => {
    const out: string[] = []
    for (let i = 0; i < n; i++) {
      await page.keyboard.press('Tab')
      out.push(await describe())
    }
    return out
  }

  // A: clean reflection (Save aria-disabled), from the left slot.
  await page.locator('.slot-btn[data-slot="0"]').focus()
  const a = await cycle(14)

  // B: dirty reflection (Save fully enabled), from the left slot again.
  await page.locator('.notebook-reflection').fill('x')
  await page.locator('.slot-btn[data-slot="0"]').focus()
  const b = await cycle(14)

  // C: from the textarea itself, and from Save itself.
  await page.locator('.notebook-reflection').focus()
  const c = await cycle(6)
  await page.getByRole('button', { name: 'Save reflection' }).focus()
  const d = await cycle(6)

  const saveInfo = await page.evaluate(() => {
    const btn = document.querySelector('.notebook-save-btn') as HTMLButtonElement | null
    return btn ? `save disabled=${btn.disabled} aria-disabled=${btn.getAttribute('aria-disabled')} tabIndex=${btn.tabIndex}` : 'save missing'
  })
  expect({ a, b, c, d, saveInfo }, 'focus scopes').toEqual({ a: ['__x__'] })
})
