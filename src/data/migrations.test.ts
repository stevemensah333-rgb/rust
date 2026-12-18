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
    expect(await upgraded.classes.get('class-legacy-123')).toMatchObject({ schemaVersion: 2, missionIds: [], hintsEnabled: true })
    expect((await upgraded.results.get('result-legacy'))?.schemaVersion).toBe(SCHEMA_VERSION)
    upgraded.close()
  })
})
