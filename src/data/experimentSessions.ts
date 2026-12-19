// Persistence for experiment sessions, in the existing device-local `meta`
// table under `experimentSession:<profileId>:<experimentId>` keys — the same
// table and pattern the mission tutorial flag already uses. The value stored
// is the domain checkpoint (src/sim/experiment.ts), validated and migrated
// on load; a checkpoint that fails validation loads as a fresh session with
// `damaged: true`, never as a guess.
//
// Deviation recorded in docs/experiment-domain.md: sessions are device-local
// working state (like other meta records) and are not carried in .rustcoast
// backups. Mission progress remains the backup-carried record. Clearing all
// local data clears meta, sessions included.
import type { ExperimentDefinition } from '../content/types'
import {
  fromSessionCheckpoint,
  initialExperimentState,
  toSessionCheckpoint,
  type ExperimentSessionState,
} from '../sim/experiment'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

const keyOf = (profileId: string, experimentId: string) => `experimentSession:${profileId}:${experimentId}`

export async function loadExperimentSession(
  profileId: string,
  def: ExperimentDefinition,
  database: RustCoastDb = db,
): Promise<{ state: ExperimentSessionState; damaged: boolean }> {
  const record = await database.meta.get(keyOf(profileId, def.experimentId))
  if (!record || record.value === null || record.value === undefined) {
    return { state: initialExperimentState(def), damaged: false }
  }
  const saved = fromSessionCheckpoint(record.value, def)
  if (!saved) return { state: initialExperimentState(def), damaged: true }
  return { state: saved, damaged: false }
}

// Saves to one session run one after another, as mission saves do, so a quick
// save followed by another cannot land out of order.
const saveQueue = new Map<string, Promise<void>>()

export function saveExperimentSession(
  profileId: string,
  state: ExperimentSessionState,
  database: RustCoastDb = db,
): Promise<void> {
  const key = keyOf(profileId, state.experimentId)
  const previous = saveQueue.get(key) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(async () => {
    await database.meta.put({ key, value: toSessionCheckpoint(state), schemaVersion: SCHEMA_VERSION })
  })
  saveQueue.set(key, run)
  void run.finally(() => {
    if (saveQueue.get(key) === run) saveQueue.delete(key)
  })
  return run
}
