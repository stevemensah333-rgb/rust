import { expect, exploreCreatedAt, loadedFonts, test, waitForServiceWorker } from './helpers.ts'
import { finishRemaining, nextCondition, recordNotes, runCondition } from './labRun.ts'

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/#/explore')
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
})

test('the town hub works offline: six pins, the illustrated map and a lab link', async ({ page, context }) => {
  await page.goto('/#/explore')
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await waitForServiceWorker(page)

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('main .th-pin')).toHaveCount(6)
  await expect(page.getByTestId('town-map')).toBeVisible()
  await page.locator('main .th-pin[data-location="restoration-studio"]').click()
  await page.locator('.th-selected').getByRole('link', { name: 'Start investigation' }).click()
  await expect(page.getByRole('heading', { name: 'Experiment 5: Quick Silver' })).toBeVisible()
})

test('deep link opens offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/teacher')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Teacher' })).toBeVisible()
})

test('the optional shipyard challenge opens offline, from the cached lazy chunk', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/challenge/shipyard-anode')
  await expect(fresh.getByRole('heading', { name: 'The shipyard challenge' })).toBeVisible()
  // A fresh learner has not completed Exp3: the decision waits, with the lab one link away.
  await expect(fresh.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
  await expect(fresh.getByRole('link', { name: 'Open the Fruit Juice Objective lab' })).toHaveAttribute('href', '#/experiment/fruit-juice-objective?from=challenge')
})

test('the optional pier decision opens offline, from the same cached chunk (V3.2 Task 7)', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/challenge/pier-protection')
  await expect(fresh.getByRole('heading', { name: 'The pier decision' })).toBeVisible()
  await expect(fresh.getByRole('heading', { name: 'Finish the lab first' })).toBeVisible()
})

test('Field Scan opens offline from its cached lazy chunk and saves a field note (A15)', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/field-scan?task=field%3Aprotective-coating')
  await expect(fresh.getByRole('heading', { level: 1, name: 'Field Scan' })).toBeVisible()
  await fresh.getByLabel('I cannot go out: use a curated example').check()
  await fresh.getByRole('button', { name: 'Save to notebook' }).click()
  await expect(fresh.getByText(/It counts for “Find a protective coating”/)).toBeVisible()
})

test('data saves and survives a reload', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  const saved = await exploreCreatedAt(page)
  expect(saved).toEqual(expect.any(Number))
  await page.reload()
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  // Same record, not a new one made at startup: the save really stuck.
  expect(await exploreCreatedAt(page)).toBe(saved)
})

test('the Quick Silver bench runs offline, keeps its recorded trial, and completes', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/experiment/quick-silver')
  const bench = fresh.getByTestId('quick-silver-bench')
  await expect(bench).toBeVisible()
  await fresh.getByLabel('Contact — aluminium touching the silver, both in electrolyte', { exact: true }).check()
  await fresh.getByRole('button', { name: /Standard virtual soak/ }).click()
  await fresh.getByRole('button', { name: 'Continue to prediction' }).click()
  await fresh.getByLabel('Yes — with aluminium touching it in the electrolyte, the tarnish should fade and the silver brighten', { exact: true }).check()
  await fresh.getByRole('button', { name: 'Run trial' }).click()
  await expect(bench).toHaveAttribute('data-appearance', 'quick-silver-lifted-bright')
  await expect(bench).toHaveAttribute('data-tarnish', 'lifted')
  await expect(bench).toHaveAttribute('data-aluminium', 'darkened')

  // Wait until the device-local checkpoint save has actually landed in
  // IndexedDB (the save is queued async after the state change; reloading
  // before it commits can lose the trial on a slow runner), then reload.
  await expect
    .poll(
      () =>
        fresh.evaluate(
          () =>
            new Promise<string>((resolve, reject) => {
              const open = indexedDB.open('rust-coast')
              open.onerror = () => reject(open.error)
              open.onsuccess = () => {
                const get = open.result.transaction('meta').objectStore('meta').getAll()
                get.onsuccess = () => resolve(JSON.stringify(get.result))
                get.onerror = () => reject(get.error)
              }
            }),
        ),
      { timeout: 15_000 },
    )
    .toContain('quick-silver-lifted-bright')

  // The recorded trial-on evidence survives an offline reload (checkpoint resume).
  await fresh.reload()
  const resumed = fresh.getByTestId('quick-silver-bench')
  await expect(resumed).toBeVisible()
  await expect(resumed.locator('[data-recorded-code="quick-silver-lifted-bright"]')).toBeVisible({ timeout: 15_000 })

  // …and the lab completes fully offline (explanation and the required noncontact control included).
  await recordNotes(fresh)
  await fresh.getByRole('button', { name: 'Continue', exact: true }).click()
  await fresh.getByRole('button', { name: 'Explain your results' }).click()
  for (const label of [
    /Touching completes an electrical path/,
    /silver compound \(mainly silver sulfide\) gains electrons/,
    /Aluminium atoms give up electrons/,
    /same electrolyte and soak but no touching path/,
    /need professional assessment/,
  ]) {
    await fresh.getByRole('radio', { name: label }).check()
    await fresh.getByRole('button', { name: 'Check answer' }).click()
  }
  await finishRemaining(fresh, 'quick-silver', ['noncontact'])
})

test('uses the bundled fonts, even offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Explore the town' })).toBeVisible()
  const fonts = await loadedFonts(page)
  expect(fonts).toContain('Atkinson Hyperlegible 400')
  expect(fonts.some((f) => f.startsWith('Bricolage Grotesque'))).toBe(true)
  const heading = await page.getByRole('heading', { level: 1 }).evaluate((h) => getComputedStyle(h).fontFamily)
  expect(heading).toContain('Bricolage Grotesque')
})

test('Exp2 completes fully offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/experiment/mr-copper-miss-sulfate')
  await expect(fresh.getByRole('heading', { name: 'Experiment 2: Mr. Copper and Miss Sulfate' })).toBeVisible()
  await fresh.locator('[data-specimen="Mg"]').click()
  await fresh.getByRole('button', { name: 'Continue to prediction' }).click()
  await fresh.getByLabel('A copper coating forms on the specimen', { exact: true }).check()
  await fresh.getByRole('button', { name: 'Run trial' }).click()
  await expect(fresh.getByRole('cell', { name: 'Rapid reaction — reddish copper deposit forms and bubbles rise' })).toBeVisible()
  await recordNotes(fresh)
  await fresh.getByRole('button', { name: 'Continue', exact: true }).click()
  // C07: the explanation opens after all six metals are observed.
  for (const c of ['al', 'zn', 'fe', 'sn', 'pb']) {
    await nextCondition(fresh)
    await runCondition(fresh, 'mr-copper-miss-sulfate', c)
  }
  await fresh.getByRole('button', { name: 'Explain your results' }).click()
  for (const label of [
    /Metals above copper in the activity order/,
    /The specimen metal is oxidised/,
    /The blue is dissolved copper ions/,
    /Activity order is about tendency to react/,
    /The coating is copper metal deposited/,
    /Both sit just above copper/,
  ]) {
    await fresh.getByLabel(label).check()
    await fresh.getByRole('button', { name: 'Check answer' }).click()
  }
  // The ordering item: move rows until the guide order sits at each position.
  const wanted = ['Magnesium', 'Aluminium', 'Zinc', 'Iron (steel)', 'Tin', 'Lead']
  const rows = fresh.locator('.labframe-sequence-row')
  for (let i = 0; i < wanted.length; i++) {
    for (let guard = 0; guard < 12; guard++) {
      const texts = await rows.allTextContents()
      if (texts.findIndex((t) => t.includes(wanted[i]!)) === i) break
      await fresh.getByRole('button', { name: new RegExp(`Move “${wanted[i]}” up`) }).click()
    }
  }
  await fresh.getByRole('button', { name: 'Check answer' }).click()
  await fresh.getByLabel(/This order ranks metals by displacing copper/).check()
  await fresh.getByRole('button', { name: 'Check answer' }).click()
  // The last correct answer completes it: all six metals already have evidence.
  await expect(fresh.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
})

test('Exp6 completes fully offline', async ({ page, context }) => {
  await page.goto('/#/explore')
  await waitForServiceWorker(page)
  await context.setOffline(true)

  const fresh = await context.newPage()
  await fresh.goto('/#/experiment/silver-pennies')
  await expect(fresh.getByRole('heading', { name: 'Experiment 6: Silver Pennies' })).toBeVisible()
  await fresh.getByLabel('Correct polarity — zinc anode (+), penny cathode (−)', { exact: true }).check()
  await fresh.getByRole('button', { name: /Standard powered run \(1 hour\)/ }).click()
  await fresh.getByRole('button', { name: 'Continue to prediction' }).click()
  await fresh.getByLabel('A silver-coloured zinc coating forms on the penny', { exact: true }).check()
  await fresh.getByRole('button', { name: 'Run trial' }).click()
  await expect(fresh.getByTestId('silver-pennies-bench')).toHaveAttribute('data-appearance', 'silver-penny-standard-bright')
  await recordNotes(fresh)
  await fresh.getByRole('button', { name: 'Continue', exact: true }).click()
  await fresh.getByRole('button', { name: 'Explain your results' }).click()
  for (const label of [
    /Zinc is the anode connected to the positive terminal/,
    /Zinc ions gain electrons at the penny surface/,
    /Zinc atoms lose electrons \(oxidation\)/,
    /The external source supplies energy and drives the electron flow/,
  ]) {
    await fresh.getByRole('radio', { name: label }).check()
    await fresh.getByRole('button', { name: 'Check answer' }).click()
  }
  await fresh.getByRole('checkbox', { name: /Reversed polarity, so the penny is no longer the cathode/ }).check()
  await fresh.getByRole('checkbox', { name: /No-power control: the external source is off/ }).check()
  await fresh.getByRole('checkbox', { name: /Incomplete\/invalid connection/ }).check()
  await fresh.getByRole('button', { name: 'Check answer' }).click()
  for (const label of [
    /silver-coloured zinc coating now covers the penny/,
    /prolonged plating can look duller/,
    /Hydrogen bubbles may occur near the cathode/,
  ]) {
    await fresh.getByRole('radio', { name: label }).check()
    await fresh.getByRole('button', { name: 'Check answer' }).click()
  }
  await expect(fresh.getByRole('heading', { name: 'Experiment complete' })).toBeVisible()
})

test('a first visit never says a new version is ready, even when the page reopens while the app is still being saved', async ({ page }) => {
  // Firefox can show the just-installed service worker as "waiting" to a page that reopens mid-install.
  // Nothing older is running that page, so there is nothing to update. (Ported from town-firefox-fix ab782a8,
  // readiness check moved from the old town heading to the landing heading.)
  const prompt = page.getByText('A new version is ready. Reload to update.')
  const swState = () =>
    page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration()
      return JSON.stringify({ controlled: navigator.serviceWorker.controller !== null, installing: r?.installing?.state, waiting: r?.waiting?.state, active: r?.active?.state })
    })
  for (let i = 0; i < 4; i++) {
    await page.goto('about:blank')
    await page.goto('/#/')
    await expect(page.getByRole('heading', { name: 'A coast under threat. A mystery to uncover.' })).toBeAttached()
    await page.waitForTimeout(400)
    expect(await prompt.count(), `visit ${i + 1}: ${await swState()}`).toBe(0)
  }
  await waitForServiceWorker(page)
  await page.reload()
  await page.waitForTimeout(400)
  expect(await prompt.count(), `after install: ${await swState()}`).toBe(0)
})
