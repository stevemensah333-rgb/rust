// Shared e2e drivers for finished and part-finished labs. Each lab opens as a
// game with its own play-through spec, so other specs either play the
// Experiment 1 voyage here (the real learner path) or save lab evidence made
// by the real reducer (src/data/ending.test.ts writes the fixture files).
import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'

export interface SavedRow { key: string; value: unknown; schemaVersion?: number }
type PartSet = 'quick-silver-started' | 'poly-coat-started' | 'exp1-one-cup' | 'class'

const fixture = <T>(name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as T

/** Six finished labs in official order, then one finished game. */
export const sixLabs = (): SavedRow[] => fixture<SavedRow[]>('six-labs.json')

/** Writes saved records for the app's own database (which the page must have opened), then reloads. A null value deletes. */
export async function plant(page: Page, rows: readonly SavedRow[]): Promise<void> {
  await expect(page.locator('[data-storage]')).toHaveAttribute('data-storage', 'ok')
  await page.evaluate(async (all) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('rust-coast')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('meta', 'readwrite')
      for (const row of all) {
        if (row.value === null) tx.objectStore('meta').delete(row.key)
        else tx.objectStore('meta').put({ schemaVersion: 4, ...row })
      }
      tx.oncomplete = () => ok()
      tx.onerror = () => no(tx.error)
    })
    db.close()
  }, rows as SavedRow[])
  await page.reload()
}

/** Saves one finished lab for the explore learner. */
export async function finishLab(page: Page, experimentId: string): Promise<void> {
  await plant(page, sixLabs().filter((r) => r.key.endsWith(`:${experimentId}`)))
}

/** Saves part-finished labs for one learner. */
export async function plantPart(page: Page, set: PartSet, scope = 'explore'): Promise<void> {
  const rows = fixture<Record<PartSet, { experimentId: string; value: unknown }[]>>('part-labs.json')[set]
  await plant(page, rows.map((r) => ({ key: `experimentSession:${scope}:${r.experimentId}`, value: r.value })))
}

/** Reads one saved record (undefined when there is none). */
export async function savedRow<T>(page: Page, key: string): Promise<T | undefined> {
  return page.evaluate(async (k) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('rust-coast')
      r.onsuccess = () => ok(r.result)
      r.onerror = () => no(r.error)
    })
    try {
      return await new Promise<T | undefined>((ok, no) => {
        const r = db.transaction('meta', 'readonly').objectStore('meta').get(k)
        r.onsuccess = () => ok((r.result as { value?: T } | undefined)?.value)
        r.onerror = () => no(r.error)
      })
    } finally {
      db.close()
    }
  }, key)
}

const EXP1_ANSWERS: readonly RegExp[] = [
  /^Anode, Cathode, Metallic pathway, Electrolyte/,
  /^Both on the wool/,
  /salt-water wool turned murky/,
  /^Water and salt water show visible rust/,
  /^Dissolved salt adds ions/,
  /^Bubbles alone do not prove/,
  /^Keep it as dry as practical/,
  /^Conditions affected visible change/,
]
export const VOYAGE_LOG = 'TEST: cups 1 and 2 went brown, cup 4 fell apart'

/** Plays the Experiment 1 voyage from its first screen into harbour, which completes the lab and protects the pier. */
export async function completeExp1(page: Page, protection: 'Barrier paint' | 'Zinc anodes' | 'Impressed current' = 'Zinc anodes'): Promise<void> {
  const tap = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).click()
  for (const c of ['anode', 'cathode', 'metallic path', 'electrolyte']) await tap(`Meet the ${c}`)
  await tap('Go to the test bench')
  for (const n of [1, 2, 3, 4]) await tap(new RegExp(`^Cup ${n} .*pour it in`))
  await tap('All filled. Make a prediction')
  await tap(/^Cup 4 .*will change the most/)
  await tap('Start the clock')
  for (const next of ['5-minute look', '15–20-minute look']) {
    await tap('No change I can see')
    await tap('Same for the other cups')
    await tap(`Move the clock to ${next}`)
  }
  await tap('Something changed')
  await tap('Same for the other cups')
  await tap(/^Cup 4 .*changed the most/)
  await tap('Wait until 24 hours')
  await page.getByRole('textbox', { name: /^Ship’s log/ }).fill(VOYAGE_LOG)
  await tap('Report to the Captain')
  for (const a of EXP1_ANSWERS) {
    await tap(a)
    await tap('Next')
  }
  await tap(/^Salt water with plenty of oxygen/)
  await tap('Next')
  for (const f of ['Barrier paint', 'Impressed current', 'Zinc anodes']) await tap(new RegExp(`^${f}`))
  if (protection !== 'Zinc anodes') await tap(new RegExp(`^(✓ )?${protection}`))
  await tap(new RegExp(`^Use ${protection} and sail$`, 'i'))
  await expect(page.getByRole('heading', { name: 'Safe in harbour' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Experiment 1 complete.')).toBeVisible()
}
