// C09: a restore is all or nothing. If the device runs out of space (or any
// write fails) part-way through, nothing on the device changes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { exportBackup, parseBackup, restoreBackup } from './backup'
import { db } from './db'
import { loadFieldObservations, saveFieldObservation } from './fieldObservations'
import { putRecord } from './records'
import { loadTownChallenge, saveTownChallenge } from './townChallenges'

async function snapshot() {
  const [profiles, classes, results, meta] = await Promise.all([db.profiles.toArray(), db.classes.toArray(), db.results.toArray(), db.meta.toArray()])
  return JSON.stringify({ profiles, classes, results, meta: meta.filter((m) => m.key.startsWith('fieldObservation:') || m.key.startsWith('experimentSession:') || m.key.startsWith('townChallenge:')) })
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(() => vi.restoreAllMocks())

describe('restore rolls back on a failed write (C09)', () => {
  it('a quota error while writing field notes leaves profiles, classes and notes exactly as before', async () => {
    // The file: one learner and one note.
    await putRecord('profiles', { id: 'explore', nickname: 'From file', classId: null, createdAt: 1 })
    await saveFieldObservation({
      version: 2, id: 'obs-file', profileId: 'explore', taskId: 'field:visible-corrosion', tags: ['visible-corrosion'],
      provenance: 'field-manual', description: 'TEST: note in the file', confirmed: true, relatedExperimentId: 'corrosion-exposure',
      photo: null, classification: null, createdAt: 1,
    })
    const parsed = parseBackup(await exportBackup())
    if (!parsed.ok) throw new Error(parsed.error)

    // The device now holds different data.
    await db.delete()
    await db.open()
    await putRecord('profiles', { id: 'explore', nickname: 'On device', classId: null, createdAt: 5 })
    await putRecord('classes', { id: 'c9', name: '9C', nicknames: ['Kofi'], experimentIds: ['poly-coat'], hintsEnabled: true, createdAt: 6 })
    await saveFieldObservation({
      version: 2, id: 'obs-device', profileId: 'explore', taskId: 'field:protective-coating', tags: ['protective-coating'],
      provenance: 'field-manual', description: 'TEST: note on the device', confirmed: true, relatedExperimentId: 'poly-coat',
      photo: null, classification: null, createdAt: 5,
    })
    const before = await snapshot()

    // The last write of the restore fails as if storage were full.
    const real = db.meta.bulkPut.bind(db.meta)
    let calls = 0
    vi.spyOn(db.meta, 'bulkPut').mockImplementation(((...args: Parameters<typeof real>) => {
      calls++
      if (calls === 2) return Promise.reject(new DOMException('Storage is full', 'QuotaExceededError'))
      return real(...args)
    }) as typeof real)

    await expect(restoreBackup(parsed.backup)).rejects.toThrow()
    vi.restoreAllMocks()
    expect(await snapshot()).toBe(before)
    expect((await loadFieldObservations('explore')).map((n) => n.id)).toEqual(['obs-device'])
    expect((await db.profiles.get('explore'))?.nickname).toBe('On device')

    // Once there is space again, the same file restores cleanly.
    await restoreBackup(parsed.backup)
    expect((await loadFieldObservations('explore')).map((n) => n.id)).toEqual(['obs-file'])
    expect(await db.classes.count()).toBe(0)
  })

  it('a quota error while writing application decisions leaves the device decision untouched', async () => {
    const mk = (completed: boolean) => ({
      version: 1 as const, challengeId: 'shipyard-anode', completed, firstTryComplete: completed,
      choiceId: 'zinc-anode', justificationId: 'zinc-more-reactive', attempts: 1, updatedAt: 1,
    })
    await putRecord('profiles', { id: 'explore', nickname: 'From file', classId: null, createdAt: 1 })
    await saveTownChallenge('explore', mk(true))
    const parsed = parseBackup(await exportBackup())
    if (!parsed.ok) throw new Error(parsed.error)

    await db.delete()
    await db.open()
    await putRecord('profiles', { id: 'explore', nickname: 'On device', classId: null, createdAt: 5 })
    const before = await snapshot()

    // bulkPut order: sessions, field notes, application decisions (the third).
    const real = db.meta.bulkPut.bind(db.meta)
    let calls = 0
    vi.spyOn(db.meta, 'bulkPut').mockImplementation(((...args: Parameters<typeof real>) => {
      calls++
      if (calls === 3) return Promise.reject(new DOMException('Storage is full', 'QuotaExceededError'))
      return real(...args)
    }) as typeof real)
    await expect(restoreBackup(parsed.backup)).rejects.toThrow()
    vi.restoreAllMocks()
    expect(await snapshot()).toBe(before)
    expect(await loadTownChallenge('explore', 'shipyard-anode')).toBeNull()

    await restoreBackup(parsed.backup)
    expect((await loadTownChallenge('explore', 'shipyard-anode'))?.completed).toBe(true)
  })
})
