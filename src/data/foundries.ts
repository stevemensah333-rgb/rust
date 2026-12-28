// Per-student save for the Experiment 2 foundry game, kept like the voyage: game
// progress and rewards only. Lab evidence stays in the experiment session.
import type { ExperimentDefinition, ExplanationItemDef } from '../content/types'
import { validFoundryRecord, type FoundryRecord } from '../game/foundry/foundryModel'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export const FOUNDRY_KEY_PREFIX = 'foundry:'
export const foundryKey = (profileId: string) => `${FOUNDRY_KEY_PREFIX}${profileId}`

/** Questions asked one by one; the ranking is the lab's sequence item. */
export const askedItems = (def: ExperimentDefinition) =>
  def.explanation.filter((i): i is Extract<ExplanationItemDef, { kind: 'single' }> => i.kind === 'single')
export const readFoundry = (value: unknown, def: ExperimentDefinition) => validFoundryRecord(value, askedItems(def).length)

export async function loadFoundry(profileId: string, def: ExperimentDefinition, database: RustCoastDb = db): Promise<FoundryRecord | null> {
  try {
    const row = await database.meta.get(foundryKey(profileId))
    return row ? readFoundry(row.value, def) : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Saves run in order, so a quick second save cannot be overtaken by the first. */
export function saveFoundry(profileId: string, record: FoundryRecord, database: RustCoastDb = db): Promise<void> {
  const run = queue.catch(() => undefined).then(async () => {
    await database.meta.put({ key: foundryKey(profileId), value: record, schemaVersion: SCHEMA_VERSION })
  })
  queue = run
  return run
}
