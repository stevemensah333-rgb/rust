import { db, type RustCoastDb } from './db'
import { SCHEMA_VERSION } from './schema'

export type StorageState = 'ok' | 'unavailable'
export type PersistResult = 'granted' | 'denied' | 'unsupported'

/** Checks that IndexedDB really works here (it may not on file://). */
export async function checkStorage(database: RustCoastDb = db): Promise<StorageState> {
  try {
    await database.open()
    await database.meta.put({ key: 'probe', value: null, schemaVersion: SCHEMA_VERSION })
    const back = await database.meta.get('probe')
    await database.meta.delete('probe')
    return back ? 'ok' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}

/** Asks the browser not to clear our storage under pressure. */
export async function requestPersistentStorage(
  nav: Pick<Navigator, 'storage'> = navigator,
): Promise<PersistResult> {
  if (!nav.storage || typeof nav.storage.persist !== 'function') return 'unsupported'
  try {
    return (await nav.storage.persist()) ? 'granted' : 'denied'
  } catch {
    return 'denied'
  }
}

/**
 * True on iPhone and iPad when the app isn't installed: Safari can clear a
 * site's storage after about a week without use (spec §11). iPadOS reports a
 * Mac user agent, so a "Macintosh" with a touch screen counts as an iPad.
 */
export function shouldSuggestInstall(env: {
  userAgent: string
  maxTouchPoints: number
  standalone: boolean
}): boolean {
  if (env.standalone) return false
  if (/iPad|iPhone|iPod/.test(env.userAgent)) return true
  return /Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1
}
