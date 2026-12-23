import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { RustCoastDb, db } from './db'
import { SCHEMA_VERSION } from './schema'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'

beforeEach(async () => {
  db.close()
  await db.delete()
})

describe('schema migration 1 to current', () => {
  it('keeps profiles, drops retired mission progress and old results, and gives classes all six labs', async () => {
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
    expect(upgraded.tables.map((t) => t.name)).not.toContain('progress')
    const cls = await upgraded.classes.get('class-legacy-123')
    expect(cls).toMatchObject({ schemaVersion: SCHEMA_VERSION, experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: true })
    expect(cls).not.toHaveProperty('missionIds')
    expect(await upgraded.results.count()).toBe(0)
    upgraded.close()
  })

describe('schema migration 2 to current', () => {
  it('restamps profiles and keeps class settings while replacing mission assignments', async () => {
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
    expect(await upgraded.profiles.get('p1')).toMatchObject({ nickname: 'Ama', schemaVersion: SCHEMA_VERSION })
    expect(await upgraded.classes.get('c1')).toMatchObject({ experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: false, nicknames: ['Ama'], schemaVersion: SCHEMA_VERSION })
    upgraded.close()
  })
})
})
