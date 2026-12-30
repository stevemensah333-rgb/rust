// Per-student save for the Experiment 5 studio game, kept like the
// other games: game progress and rewards only.
import type { ExperimentDefinition } from '../content/types'
import { validStudioRecord, type StudioRecord } from '../game/studio/studioModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const STUDIO_KEY_PREFIX = 'studio:'
export const studioKey = (profileId: string) => `${STUDIO_KEY_PREFIX}${profileId}`
export const readStudio = (value: unknown, def: ExperimentDefinition) => validStudioRecord(value, def.explanation.length)

export async function loadStudio(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<StudioRecord | null> {
  try {
    const row = await database.meta.get(studioKey(profileId))
    return row ? readStudio(row.value, def) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function saveStudio(profileId: string, record: StudioRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: studioKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
