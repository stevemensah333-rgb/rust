// Unfinished Exp1 four-cup comparisons live only in this tab's
// sessionStorage (src/ui/labframe/FourCupLab.tsx). They are not evidence.
// When the saved sessions are replaced (Load saved progress) or wiped
// (clear all data), an unfinished comparison must not come back on top of
// the restored work, so these helpers remove them.

export const UNSAVED_COMPARE_PREFIX = 'rc-exp1-compare:'

export function unsavedCompareKey(profileId: string): string {
  return `${UNSAVED_COMPARE_PREFIX}${profileId}`
}

/** Removes every unfinished comparison in this tab. Storage blocked or absent: nothing to do. */
export function clearUnsavedComparisons(): void {
  try {
    const store = globalThis.sessionStorage
    if (!store) return
    const keys: string[] = []
    for (let i = 0; i < store.length; i += 1) {
      const k = store.key(i)
      if (k?.startsWith(UNSAVED_COMPARE_PREFIX)) keys.push(k)
    }
    for (const k of keys) store.removeItem(k)
  } catch {
    // Storage blocked: there is nothing stored to clear.
  }
}
