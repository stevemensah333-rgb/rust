// Per-student save for the Experiment 6 plating game, kept like the
// other games: game progress and rewards only.
import type { ExperimentDefinition } from '../content/types'
import { validPlatingRecord, type PlatingRecord } from '../game/plating/platingModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const PLATING_KEY_PREFIX = 'plating:'
export const platingKey = (profileId: string) => `${PLATING_KEY_PREFIX}${profileId}`
export const readPlating = (value: unknown, def: ExperimentDefinition) => validPlatingRecord(value, def.explanation.length)

export async function loadPlating(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<PlatingRecord | null> {
  try {
    const row = await database.meta.get(platingKey(profileId))
    return row ? readPlating(row.value, def) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function savePlating(profileId: string, record: PlatingRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: platingKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
