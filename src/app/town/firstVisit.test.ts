import { beforeEach, describe, expect, it } from 'vitest'
import {
  ORIENTATION_DISMISSED_KEY,
  dismissOrientation,
  orientationWasDismissed,
  resetOrientationMemoryForTests,
  type PreferenceStorage,
  type PreferenceStores,
} from './firstVisit'

function storage(): PreferenceStorage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value) },
  }
}

beforeEach(() => resetOrientationMemoryForTests())

describe('first-visit orientation preference', () => {
  it('shows on a fresh visit and remembers dismissal in local storage', () => {
    const local = storage()
    const stores: PreferenceStores = { local: () => local, session: () => storage() }
    expect(orientationWasDismissed(stores)).toBe(false)

    dismissOrientation(stores)

    expect(local.getItem(ORIENTATION_DISMISSED_KEY)).toBe('1')
    expect(orientationWasDismissed(stores)).toBe(true)
  })

  it('uses session storage when local storage cannot be accessed', () => {
    const session = storage()
    const stores: PreferenceStores = {
      local: () => { throw new Error('blocked') },
      session: () => session,
    }

    dismissOrientation(stores)

    expect(session.getItem(ORIENTATION_DISMISSED_KEY)).toBe('1')
    expect(orientationWasDismissed(stores)).toBe(true)
  })

  it('falls back to session storage when the persistent write fails', () => {
    const session = storage()
    const stores: PreferenceStores = {
      local: () => ({
        getItem: () => null,
        setItem: () => { throw new Error('quota') },
      }),
      session: () => session,
    }

    dismissOrientation(stores)

    expect(session.getItem(ORIENTATION_DISMISSED_KEY)).toBe('1')
    expect(orientationWasDismissed(stores)).toBe(true)
  })

  it('never blocks dismissal when both stores are unavailable; memory lasts for this app session', () => {
    const blocked: PreferenceStores = {
      local: () => { throw new Error('blocked') },
      session: () => { throw new Error('blocked') },
    }

    expect(() => dismissOrientation(blocked)).not.toThrow()
    expect(orientationWasDismissed(blocked)).toBe(true)
    resetOrientationMemoryForTests()
    expect(orientationWasDismissed(blocked)).toBe(false)
  })
})
