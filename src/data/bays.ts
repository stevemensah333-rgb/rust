// Per-student save for the Experiment 3 electrical bay game, kept like the
// voyage and the foundry: game progress and rewards only.
import type { ExperimentDefinition } from '../content/types'
import { validBayRecord, type BayRecord } from '../game/bay/bayModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const BAY_KEY_PREFIX = 'bay:'
export const bayKey = (profileId: string) => `${BAY_KEY_PREFIX}${profileId}`
export const readBay = (value: unknown, def: ExperimentDefinition) => validBayRecord(value, def.explanation.length)

export async function loadBay(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<BayRecord | null> {
  try {
    const row = await database.meta.get(bayKey(profileId))
    return row ? readBay(row.value, def) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function saveBay(profileId: string, record: BayRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: bayKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
