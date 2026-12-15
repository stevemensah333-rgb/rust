import { db, type RustCoastDb } from './db'
import { ensureExploreProfile } from './records'
import { checkStorage, type StorageState } from './storage'

export interface BootResult {
  storage: StorageState
}

/**
 * Runs once at startup: checks storage, then sets up explore mode.
 * Persistent storage is not requested here; see persistence.ts.
 */
export async function bootData(database: RustCoastDb = db): Promise<BootResult> {
  const storage = await checkStorage(database)
  if (storage === 'ok') await ensureExploreProfile(database)
  return { storage }
}
