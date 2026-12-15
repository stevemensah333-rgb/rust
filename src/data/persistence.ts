// Asking the browser to keep our storage (navigator.storage.persist()).
// We ask once per device, and only after the first save worth protecting,
// so the first open stays free of prompts (Firefox shows one).
import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION, type DataTableName, type RecordOf } from './schema'
import { requestPersistentStorage, type PersistResult } from './storage'

export const PERSISTENCE_KEY = 'persistence'

export interface PersistenceRecord {
  /** 'pending' until the browser answers (it may never, if a prompt is ignored). */
  status: PersistResult | 'pending'
  trigger: DataTableName
  askedAt: number
  answeredAt: number | null
}

/** A first mission completed, a student profile created, or a class created. */
export function isMeaningfulSave<T extends DataTableName>(
  table: T,
  record: Omit<RecordOf<T>, 'schemaVersion'>,
): boolean {
  const r = record as Record<string, unknown>
  if (table === 'classes') return true
  if (table === 'profiles') return r.id !== 'explore'
  if (table === 'progress') return r.status === 'solved'
  return false
}

export async function readPersistence(database: RustCoastDb = db): Promise<PersistenceRecord | undefined> {
  return (await database.meta.get(PERSISTENCE_KEY))?.value as PersistenceRecord | undefined
}

/**
 * Asks once per device. The claim is written in a transaction so two saves at
 * once can't both ask. The browser's answer is recorded when it arrives, without
 * holding up the save that triggered it.
 */
export async function requestPersistenceOnce(
  trigger: DataTableName,
  database: RustCoastDb = db,
  nav: Pick<Navigator, 'storage'> | undefined = globalThis.navigator,
): Promise<void> {
  const claimed = await database.transaction('rw', database.meta, async () => {
    if (await database.meta.get(PERSISTENCE_KEY)) return null
    const record: PersistenceRecord = { status: 'pending', trigger, askedAt: Date.now(), answeredAt: null }
    await database.meta.put({ key: PERSISTENCE_KEY, value: record, schemaVersion: SCHEMA_VERSION })
    return record
  })
  if (!claimed) return

  void requestPersistentStorage(nav ?? ({} as Pick<Navigator, 'storage'>))
    .then((status) =>
      database.meta.put({
        key: PERSISTENCE_KEY,
        value: { ...claimed, status, answeredAt: Date.now() } satisfies PersistenceRecord,
        schemaVersion: SCHEMA_VERSION,
      }),
    )
    .catch(() => {
      // The answer couldn't be recorded (for example the database closed). The claim stays, so we don't ask again.
    })
}
