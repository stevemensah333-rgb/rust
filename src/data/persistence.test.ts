import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bootData } from './boot'
import { db } from './db'
import { PERSISTENCE_KEY, isMeaningfulSave, readPersistence } from './persistence'
import { ensureExploreProfile, putRecord } from './records'

let persistCalls = 0

function stubPersist(impl: () => Promise<boolean>) {
  persistCalls = 0
  vi.stubGlobal('navigator', {
    storage: {
      persist: () => {
        persistCalls++
        return impl()
      },
    },
  })
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const student = { id: 's1', nickname: 'Ama', classId: 'c1', createdAt: 1 }
const aClass = { id: 'c1', name: '9B', nicknames: ['Ama'], missionIds: ['shipyard'], hintsEnabled: true, createdAt: 1 }
const progress = (status: 'not-started' | 'in-progress' | 'solved') => ({
  id: 's1:m1',
  profileId: 's1',
  missionId: 'm1',
  status,
  stars: 0 as const,
  checkpoint: null,
  predictions: [],
  updatedAt: 1,
})

describe('isMeaningfulSave', () => {
  it.each([
    ['the explore profile', 'profiles', { ...student, id: 'explore' }, false],
    ['a student profile', 'profiles', student, true],
    ['a class', 'classes', aClass, true],
    ['a completed mission', 'progress', progress('solved'), true],
    ['a mission in progress', 'progress', progress('in-progress'), false],
    ['an imported result', 'results', { id: 'r1', classId: 'c1', nickname: 'Ama', importedAt: 1, payload: {} }, false],
  ] as const)('%s → %s', (_, table, record, expected) => {
    expect(isMeaningfulSave(table, record)).toBe(expected)
  })
})

describe('persistent storage request', () => {
  it('is not asked for at startup or for the explore profile', async () => {
    stubPersist(async () => true)
    await bootData(db)
    await ensureExploreProfile()
    expect(persistCalls).toBe(0)
    expect(await readPersistence()).toBeUndefined()
  })

  it('is asked for after the first meaningful save, and the result is recorded', async () => {
    stubPersist(async () => true)
    await putRecord('classes', aClass)
    await vi.waitFor(async () => expect((await readPersistence())?.status).toBe('granted'))
    expect(persistCalls).toBe(1)
    expect(await readPersistence()).toMatchObject({ status: 'granted', trigger: 'classes' })
  })

  it('is asked for only once per device', async () => {
    stubPersist(async () => true)
    await putRecord('profiles', student)
    await putRecord('classes', aClass)
    await putRecord('progress', progress('solved'))
    await vi.waitFor(async () => expect((await readPersistence())?.status).toBe('granted'))
    expect(persistCalls).toBe(1)
  })

  it('records denied when the browser says no or throws, and unsupported when there is no API', async () => {
    stubPersist(async () => false)
    await putRecord('classes', aClass)
    await vi.waitFor(async () => expect((await readPersistence())?.status).toBe('denied'))

    await db.meta.delete(PERSISTENCE_KEY)
    stubPersist(() => Promise.reject(new Error('nope')))
    await putRecord('classes', aClass)
    await vi.waitFor(async () => expect((await readPersistence())?.status).toBe('denied'))

    await db.meta.delete(PERSISTENCE_KEY)
    vi.stubGlobal('navigator', {})
    await putRecord('classes', aClass)
    await vi.waitFor(async () => expect((await readPersistence())?.status).toBe('unsupported'))
  })

  it('never blocks or breaks the save itself', async () => {
    // A browser prompt that is never answered must not hold up saving.
    stubPersist(() => new Promise<boolean>(() => {}))
    await putRecord('classes', aClass)
    expect(await db.classes.get('c1')).toBeDefined()
    expect((await readPersistence())?.status).toBe('pending')
  })
})
