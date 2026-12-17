// First-visit orientation is a local UI preference, not student progress or backup data.
export const ORIENTATION_DISMISSED_KEY = 'rust-coast:orientation-dismissed'

export interface PreferenceStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface PreferenceStores {
  local: () => PreferenceStorage | null
  session: () => PreferenceStorage | null
}

const browserStores: PreferenceStores = {
  local: () => window.localStorage,
  session: () => window.sessionStorage,
}

// Last-resort fallback while this app instance remains open (for browsers that block both stores).
let dismissedInMemory = false

/** Read the saved choice safely; a blocked or missing store simply means "show the orientation". */
export function orientationWasDismissed(stores: PreferenceStores = browserStores): boolean {
  if (dismissedInMemory) return true
  try {
    if (stores.local()?.getItem(ORIENTATION_DISMISSED_KEY) === '1') return true
  } catch {
    // Private browsing or a storage policy can make even accessing localStorage throw.
  }
  try {
    return stores.session()?.getItem(ORIENTATION_DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

/** Dismiss immediately in memory, then persist when possible; session storage is the fallback. */
export function dismissOrientation(stores: PreferenceStores = browserStores): void {
  dismissedInMemory = true
  try {
    const local = stores.local()
    if (local) {
      local.setItem(ORIENTATION_DISMISSED_KEY, '1')
      return
    }
  } catch {
    // Fall back to this tab's session instead of interrupting town navigation.
  }
  try {
    stores.session()?.setItem(ORIENTATION_DISMISSED_KEY, '1')
  } catch {
    // The in-memory flag above still keeps it dismissed until the app is closed.
  }
}

/** Reset only the in-memory fallback between unit tests. */
export function resetOrientationMemoryForTests(): void {
  dismissedInMemory = false
}
