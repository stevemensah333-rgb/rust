import { beforeEach, describe, expect, it } from 'vitest'
import { db, type RustCoastDb } from './db'
import { checkStorage, requestPersistentStorage, shouldSuggestInstall } from './storage'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const navWith = (persist: () => Promise<boolean>) =>
  ({ storage: { persist } }) as unknown as Pick<Navigator, 'storage'>

describe('checkStorage', () => {
  it('returns ok with a working database', async () => {
    expect(await checkStorage()).toBe('ok')
  })

  it('returns unavailable when the database cannot open', async () => {
    const broken = { open: () => Promise.reject(new Error('blocked')) } as unknown as RustCoastDb
    expect(await checkStorage(broken)).toBe('unavailable')
  })

  it('leaves no probe record behind', async () => {
    await checkStorage()
    expect(await db.meta.count()).toBe(0)
  })
})

describe('requestPersistentStorage', () => {
  it('reports granted, denied and unsupported', async () => {
    expect(await requestPersistentStorage(navWith(async () => true))).toBe('granted')
    expect(await requestPersistentStorage(navWith(async () => false))).toBe('denied')
    expect(await requestPersistentStorage({} as Pick<Navigator, 'storage'>)).toBe('unsupported')
    expect(
      await requestPersistentStorage(navWith(() => Promise.reject(new Error('no')))),
    ).toBe('denied')
  })
})

describe('shouldSuggestInstall', () => {
  it.each([
    ['iPad UA, not installed', { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', maxTouchPoints: 5, standalone: false }, true],
    ['iPadOS desktop UA with touch', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5, standalone: false }, true],
    ['real Mac', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0, standalone: false }, false],
    ['installed iPad', { userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', maxTouchPoints: 5, standalone: true }, false],
    ['Windows Chrome', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130', maxTouchPoints: 0, standalone: false }, false],
  ])('%s', (_, env, expected) => {
    expect(shouldSuggestInstall(env)).toBe(expected)
  })
})
