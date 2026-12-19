import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { ensureExploreProfile, putRecord } from './records'
import { SCHEMA_VERSION, type Profile } from './schema'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('putRecord', () => {
  it('stamps schemaVersion on every table', async () => {
    await putRecord('profiles', { id: 'p1', nickname: 'Ama', classId: null, createdAt: 1 })
    await putRecord('progress', {
      id: 'p1:m1',
      profileId: 'p1',
      missionId: 'm1',
      status: 'in-progress',
      stars: 0,
      checkpoint: null,
      predictions: [],
      updatedAt: 1,
    })
    await putRecord('classes', { id: 'c1', name: '9B', nicknames: ['Ama'], missionIds: ['shipyard'], hintsEnabled: true, createdAt: 1 })
    await putRecord('results', { id: 'r1', classId: 'c1', nickname: 'Ama', importedAt: 1, payload: {} })

    expect((await db.profiles.get('p1'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect((await db.progress.get('p1:m1'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect((await db.classes.get('c1'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect((await db.results.get('r1'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect(SCHEMA_VERSION).toBe(3)
  })

  it('overwrites a caller-supplied schemaVersion', async () => {
    const sneaky = { id: 'p1', nickname: 'Ama', classId: null, createdAt: 1, schemaVersion: 99 }
    await putRecord('profiles', sneaky as Omit<Profile, 'schemaVersion'>)
    expect((await db.profiles.get('p1'))?.schemaVersion).toBe(SCHEMA_VERSION)
  })
})

describe('ensureExploreProfile', () => {
  it('creates the profile once', async () => {
    await ensureExploreProfile()
    const p = await ensureExploreProfile()
    expect(await db.profiles.count()).toBe(1)
    expect(p).toMatchObject({ id: 'explore', nickname: 'Explorer', classId: null, schemaVersion: SCHEMA_VERSION })
  })

  it('keeps an existing nickname', async () => {
    await putRecord('profiles', { id: 'explore', nickname: 'Kofi', classId: null, createdAt: 5 })
    const p = await ensureExploreProfile()
    expect(p.nickname).toBe('Kofi')
    expect((await db.profiles.get('explore'))?.nickname).toBe('Kofi')
  })
})
