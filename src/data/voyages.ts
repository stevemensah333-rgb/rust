// Per-student save for the Experiment 1 voyage game, in the device-local meta
// table like lab sessions. It holds game progress and rewards only; lab
// evidence stays in the experiment session.
import type { ExperimentDefinition } from '../content/types'
import { validVoyageRecord, type VoyageRecord } from '../game/voyage/voyageModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const VOYAGE_KEY_PREFIX = 'voyage:'
export const voyageKey = (profileId: string) => `${VOYAGE_KEY_PREFIX}${profileId}`

export async function loadVoyage(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<VoyageRecord | null> {
  try {
    const row = await database.meta.get(voyageKey(profileId))
    return row ? validVoyageRecord(row.value, (def.looks ?? []).map((l) => l.id), def.explanation.length) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function saveVoyage(profileId: string, record: VoyageRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: voyageKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
