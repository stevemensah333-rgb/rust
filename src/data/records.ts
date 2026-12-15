import { db, type RustCoastDb } from './db'
import { isMeaningfulSave, requestPersistenceOnce } from './persistence'
import { SCHEMA_VERSION, type DataTableName, type Profile, type RecordOf } from './schema'

/** The only way to write data records: always stamps the current schemaVersion. */
export async function putRecord<T extends DataTableName>(
  table: T,
  record: Omit<RecordOf<T>, 'schemaVersion'>,
  database: RustCoastDb = db,
): Promise<void> {
  const stamped = { ...record, schemaVersion: SCHEMA_VERSION } as RecordOf<T>
  // Each table's type matches its record type; the union of tables needs one cast.
  await (database[table] as unknown as { put(r: RecordOf<T>): Promise<unknown> }).put(stamped)
  if (isMeaningfulSave(table, record)) {
    try {
      await requestPersistenceOnce(table, database)
    } catch {
      // Asking for persistence must never break a save.
    }
  }
}

export const EXPLORE_PROFILE_ID = 'explore'

/** Creates the explore-mode profile the first time; leaves an existing one alone. */
export async function ensureExploreProfile(database: RustCoastDb = db): Promise<Profile> {
  const existing = await database.profiles.get(EXPLORE_PROFILE_ID)
  if (existing) return existing
  await putRecord(
    'profiles',
    { id: EXPLORE_PROFILE_ID, nickname: 'Explorer', classId: null, createdAt: Date.now() },
    database,
  )
  return (await database.profiles.get(EXPLORE_PROFILE_ID))!
}
