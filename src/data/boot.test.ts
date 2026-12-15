import { beforeEach, describe, expect, it } from 'vitest'
import { bootData } from './boot'
import { db, type RustCoastDb } from './db'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('bootData', () => {
  it('ok storage creates the explore profile and asks for persistence', async () => {
    let asked = false
    const nav = {
      storage: {
        persist: async () => {
          asked = true
          return true
        },
      },
    } as unknown as Pick<Navigator, 'storage'>
    expect(await bootData(db, nav)).toEqual({ storage: 'ok', persistence: 'granted' })
    expect(asked).toBe(true)
    expect(await db.profiles.get('explore')).toBeDefined()
  })

  it('unavailable storage skips everything else', async () => {
    let asked = false
    const nav = {
      storage: {
        persist: async () => {
          asked = true
          return true
        },
      },
    } as unknown as Pick<Navigator, 'storage'>
    const broken = { open: () => Promise.reject(new Error('blocked')) } as unknown as RustCoastDb
    expect(await bootData(broken, nav)).toEqual({ storage: 'unavailable', persistence: 'skipped' })
    expect(asked).toBe(false)
  })
})
