import { beforeEach, describe, expect, it } from 'vitest'
import { bootData } from './boot'
import { db, type RustCoastDb } from './db'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('bootData', () => {
  it('ok storage creates the explore profile', async () => {
    expect(await bootData(db)).toEqual({ storage: 'ok' })
    expect(await db.profiles.get('explore')).toBeDefined()
  })

  it('unavailable storage skips everything else', async () => {
    const broken = { open: () => Promise.reject(new Error('blocked')) } as unknown as RustCoastDb
    expect(await bootData(broken)).toEqual({ storage: 'unavailable' })
  })
})
