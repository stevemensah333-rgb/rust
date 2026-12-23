// Persistence for Field Scan observations (V3.1 A15), in the device-local
// `meta` table under `fieldObservation:<scope>:<id>` keys — the same table
// and pattern as experiment sessions and town challenges. Each record is
// validated by the C16 contract (src/tasks/fieldObservation.ts) on the way
// in and on the way out.
//
// Privacy: no photo bytes are stored. A15 keeps any photo in memory only
// while the learner looks at it; records always carry photo: null and
// classification: null (see the reserved slots in the contract).
// Observations are scoped to one learner (explore or a class profile) and
// never read across scopes. Loads never throw: an unreadable record is no
// evidence. Saving the same id twice replaces it (no duplicate progress).
import { validFieldObservation, type FieldObservationRecord } from '../tasks/fieldObservation'
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

const PREFIX = 'fieldObservation:'
const scopePrefix = (scope: string) => `${PREFIX}${scope}:`
const keyOf = (scope: string, id: string) => `${scopePrefix(scope)}${id}`

/** Every valid observation for one learner scope, oldest first. */
export async function loadFieldObservations(scope: string, database: RustCoastDb = db): Promise<FieldObservationRecord[]> {
  try {
    const rows = await database.meta.where('key').startsWith(scopePrefix(scope)).toArray()
    // A record counts only under its own key and scope (a copied value is ignored).
    return rows
      .flatMap((row) => {
        const r = validFieldObservation(row.value)
        return r && r.profileId === scope && row.key === keyOf(scope, r.id) ? [r] : []
      })
      .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
  } catch {
    return []
  }
}

/** Saves (or replaces) one observation. Rejects anything the contract refuses. */
export async function saveFieldObservation(record: FieldObservationRecord, database: RustCoastDb = db): Promise<void> {
  const valid = validFieldObservation(record)
  if (!valid) throw new Error('invalid field observation')
  if (valid.photo !== null || valid.classification !== null) throw new Error('photos and model results are not stored yet')
  await database.meta.put({ key: keyOf(valid.profileId, valid.id), value: valid, schemaVersion: SCHEMA_VERSION })
}

export async function deleteFieldObservation(scope: string, id: string, database: RustCoastDb = db): Promise<void> {
  await database.meta.delete(keyOf(scope, id))
}
