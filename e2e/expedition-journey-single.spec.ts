// V3.2 G12: the same expedition journey as expedition-journey.spec.ts, from
// the portable single file opened from file://, with the browser offline for
// the whole run: landing → Start investigating → stop 1 next → Exp1 in the
// real lab, its career card → stop 2 opens, rank and achievement → the pier
// decision → the town changes → a field observation → the Notebook → Save
// progress → Load saved progress on a fresh device (a new context, also
// file:// and offline) → the same expedition.
//
// Not run from file://, and why:
// - "Offline after the first visit": the single file has no service worker
//   by design (single-file.spec checks none registers). It needs no first
//   visit at all, so this run is offline from the start instead.
// - The teacher override, direct-link, keyboard, reduced-motion and 2D map
//   checks run against the PWA build (expedition-journey.spec.ts). The
//   single file is the same app; single-file.spec already opens every route
//   and lazy chunk from file://.
// - Where a browser refuses storage to file:// pages, the journey cannot
//   save, so it skips (the storage warning path is in single-file.spec).
// Chromium-scoped, like the other full Exp1 runs.
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from './helpers.ts'
import {
  completeStop1,
  decideForThePier,
  expectAfterExp1,
  expectFreshRoute,
  expectMarksAfterExp1,
  expectNoAxeViolations,
  expectNotebookAfterJourney,
  expectQuiet,
  expectTownChanged,
  freshDevice,
  loadProgressOnLanding,
  readExpedition,
  saveFieldObservation,
  saveProgressFromLanding,
  startFromLanding,
} from './expeditionJourney.ts'

const url = pathToFileURL(resolve('dist-single/rust-coast.html')).href

test.use({ viewport: { width: 1366, height: 768 } })

test('the whole expedition from file://, offline, then save and load on a fresh device: the same expedition', async ({ page, context, browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full Exp1 run is Chromium-scoped, like exp1-journey')
  test.setTimeout(300_000)
  await context.setOffline(true)

  await startFromLanding(page, url)
  test.skip((await page.locator('[data-storage]').getAttribute('data-storage')) === 'unavailable', 'storage is blocked under file:// here')
  await expectFreshRoute(page)
  await completeStop1(page, { axe: false })
  await expectAfterExp1(page)
  await expectMarksAfterExp1(page)
  await decideForThePier(page, { axe: false })
  await expectTownChanged(page)
  await saveFieldObservation(page)
  await expectNotebookAfterJourney(page)
  await expectNoAxeViolations(page, 'Notebook after the journey, from file://')
  const before = await readExpedition(page)
  expect(before.rank).toBe('Rank: Junior Investigator')
  expect(before.route[0]).toBe('harbour:mastered')
  expect(before.pier).toBe('galvanised')

  const backup = await saveProgressFromLanding(page)

  const device = await freshDevice(browser, { offline: true })
  await loadProgressOnLanding(device.page, url, backup)
  await expectQuiet(device.page)
  expect(await readExpedition(device.page)).toEqual(before)
  await expectNotebookAfterJourney(device.page)
  await device.done()
})
