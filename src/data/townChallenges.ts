// Persistence for town-challenge records, in the device-local `meta` table
// under `townChallenge:<challengeId>` keys — the same table and pattern as
// experiment sessions (src/data/experimentSessions.ts). Challenge records
// are the explore town's own working state: they are not lab results, not
// mission progress, and are not carried in .rustcoast backups. Clearing all
// local data clears meta, challenge records included. Loads never throw: a
// missing or unreadable record is simply "not done yet".
import { validTownChallengeRecord, type TownChallengeRecord } from '../town/challenge'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

const keyOf = (challengeId: string) => `townChallenge:${challengeId}`

/** The recorded result for a challenge, or null when none (or unreadable) exists. */
export async function loadTownChallenge(
  challengeId: string,
  database: RustCoastDb = db,
): Promise<TownChallengeRecord | null> {
  try {
    const record = await database.meta.get(keyOf(challengeId))
    if (!record) return null
    return validTownChallengeRecord(record.value, challengeId)
  } catch {
    return null
  }
}

// Saves to one challenge run one after another, so a quick save followed by
// another cannot land out of order.
const saveQueue = new Map<string, Promise<void>>()

export function saveTownChallenge(
  record: TownChallengeRecord,
  database: RustCoastDb = db,
): Promise<void> {
  const key = keyOf(record.challengeId)
  const previous = saveQueue.get(key) ?? Promise.resolve()
  const run = previous.catch(() => undefined).then(async () => {
    await database.meta.put({ key, value: record, schemaVersion: SCHEMA_VERSION })
  })
  saveQueue.set(key, run)
  void run.finally(() => {
    if (saveQueue.get(key) === run) saveQueue.delete(key)
  })
  return run
}
