import { db, type RustCoastDb } from './db'
import { ensureExploreProfile } from './records'
import { checkStorage, requestPersistentStorage, type PersistResult, type StorageState } from './storage'

export interface BootResult {
  storage: StorageState
  persistence: PersistResult | 'skipped'
}

/** Runs once at startup: checks storage, then sets up explore mode and asks for persistence. */
export async function bootData(
  database: RustCoastDb = db,
  nav: Pick<Navigator, 'storage'> = navigator,
): Promise<BootResult> {
  const storage = await checkStorage(database)
  if (storage === 'unavailable') return { storage, persistence: 'skipped' }
  await ensureExploreProfile(database)
  return { storage, persistence: await requestPersistentStorage(nav) }
}
