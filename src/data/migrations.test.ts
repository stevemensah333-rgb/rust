import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { RustCoastDb, db } from './db'
import { SCHEMA_VERSION } from './schema'

beforeEach(async () => {
  db.close()
  await db.delete()
})

describe('schema migration 1 to 2', () => {
  it('preserves saved rows and gives old classes safe defaults', async () => {
    const legacy = new Dexie('rust-coast')
    legacy.version(1).stores({
      profiles: 'id, classId',
      progress: 'id, profileId, missionId',
      classes: 'id',
      results: 'id, classId, nickname',
      meta: 'key',
    })
    await legacy.open()
    await legacy.table('profiles').put({ id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1, schemaVersion: 1 })
    await legacy.table('progress').put({
      id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: 'in-progress', stars: 0,
      checkpoint: null, predictions: [{ questionId: 'shipyard-anode', correct: false }], updatedAt: 2, schemaVersion: 1,
    })
    await legacy.table('classes').put({ id: 'class-legacy-123', name: 'Year 9', nicknames: ['Ama'], createdAt: 3, schemaVersion: 1 })
    await legacy.table('results').put({ id: 'result-legacy', classId: 'class-legacy-123', nickname: 'Ama', importedAt: 4, payload: {}, schemaVersion: 1 })
    legacy.close()

    const upgraded = new RustCoastDb()
    await upgraded.open()
    expect((await upgraded.profiles.get('explore'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect((await upgraded.progress.get('explore:shipyard'))?.predictions).toEqual([{ questionId: 'shipyard-anode', correct: false }])
    expect((await upgraded.progress.get('explore:shipyard'))?.schemaVersion).toBe(SCHEMA_VERSION)
    expect(await upgraded.classes.get('class-legacy-123')).toMatchObject({ schemaVersion: SCHEMA_VERSION, missionIds: [], hintsEnabled: true })
    expect((await upgraded.results.get('result-legacy'))?.schemaVersion).toBe(SCHEMA_VERSION)
    upgraded.close()
  })

describe('schema migration 2 to 3', () => {
  it('restamps rows to v3 and preserves every field', async () => {
    const stores = {
      profiles: 'id, classId',
      progress: 'id, profileId, missionId',
      classes: 'id',
      results: 'id, classId, nickname',
      meta: 'key',
    }
    const legacy = new Dexie('rust-coast')
    legacy.version(1).stores(stores)
    legacy.version(2).stores(stores)
    await legacy.open()
    await legacy.table('profiles').put({ id: 'p1', nickname: 'Ama', classId: 'c1', createdAt: 1, schemaVersion: 2 })
    await legacy.table('progress').put({
      id: 'p1:shipyard', profileId: 'p1', missionId: 'shipyard', status: 'solved', stars: 3,
      checkpoint: { step: 'observe' }, predictions: [], updatedAt: 2, schemaVersion: 2,
    })
    await legacy.table('classes').put({ id: 'c1', name: '9B', nicknames: ['Ama'], missionIds: ['shipyard'], hintsEnabled: false, createdAt: 3, schemaVersion: 2 })
    legacy.close()

    const upgraded = new RustCoastDb()
    await upgraded.open()
    expect(await upgraded.profiles.get('p1')).toMatchObject({ nickname: 'Ama', schemaVersion: 3 })
    expect(await upgraded.progress.get('p1:shipyard')).toMatchObject({ status: 'solved', stars: 3, checkpoint: { step: 'observe' }, schemaVersion: 3 })
    expect(await upgraded.classes.get('c1')).toMatchObject({ missionIds: ['shipyard'], hintsEnabled: false, schemaVersion: 3 })
    upgraded.close()
  })
})
})
