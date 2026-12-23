import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { deleteFieldObservation, loadFieldObservations, saveFieldObservation } from './fieldObservations'
import { loadTaskEvidence } from './tasks'
import { projectTasks, sanitisePreference } from '../tasks/projection'
import type { FieldObservationRecord } from '../tasks/fieldObservation'

const note = (over: Partial<FieldObservationRecord> = {}): FieldObservationRecord => ({
  version: 2,
  id: 'obs-1',
  profileId: 'explore',
  taskId: 'field:visible-corrosion',
  tags: ['visible-corrosion'],
  provenance: 'field-manual',
  description: 'Orange flakes on the bottom of the school gate.',
  confirmed: true,
  relatedExperimentId: 'corrosion-exposure',
  photo: null,
  classification: null,
  createdAt: 1,
  ...over,
})

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('field observation store (A15)', () => {
  it('starts empty, round-trips, and a repeat save replaces rather than duplicates', async () => {
    expect(await loadFieldObservations('explore')).toEqual([])
    await saveFieldObservation(note())
    await saveFieldObservation(note({ description: 'Orange flakes and a rough patch.' }))
    const all = await loadFieldObservations('explore')
    expect(all).toHaveLength(1)
    expect(all[0]!.description).toBe('Orange flakes and a rough patch.')
  })

  it('keeps learners apart: a class profile never sees explore notes', async () => {
    await saveFieldObservation(note())
    await saveFieldObservation(note({ id: 'obs-2', profileId: 'student:c1:AB' }))
    expect((await loadFieldObservations('explore')).map((o) => o.id)).toEqual(['obs-1'])
    expect((await loadFieldObservations('student:c1:AB')).map((o) => o.id)).toEqual(['obs-2'])
  })

  it('refuses invalid records and any photo reference (no photos are stored)', async () => {
    await expect(saveFieldObservation(note({ description: '  ' }))).rejects.toThrow()
    const photo = { version: 1, id: 'p1', consentedAt: 1, mimeType: 'image/jpeg', byteLength: 1000, width: 10, height: 10, metadataStripped: true, includeInBackup: false } as const
    await expect(saveFieldObservation(note({ provenance: 'field-photo', photo }))).rejects.toThrow()
    expect(await loadFieldObservations('explore')).toEqual([])
  })

  it('ignores a value stored under the wrong key or scope', async () => {
    await db.meta.put({ key: 'fieldObservation:explore:other', value: note(), schemaVersion: 1 })
    await db.meta.put({ key: 'fieldObservation:explore:obs-1', value: note({ profileId: 'student:c1:AB' }), schemaVersion: 1 })
    expect(await loadFieldObservations('explore')).toEqual([])
  })

  it('deletes one note', async () => {
    await saveFieldObservation(note())
    await deleteFieldObservation('explore', 'obs-1')
    expect(await loadFieldObservations('explore')).toEqual([])
  })

  it('a confirmed note completes its optional field task and never changes the six', async () => {
    await saveFieldObservation(note())
    const evidence = await loadTaskEvidence('explore')
    const projection = projectTasks(evidence, sanitisePreference(null))
    expect(projection.tasks.find((t) => t.id === 'field:visible-corrosion')?.status).toBe('done')
    expect(projection.official.completed).toBe(0)
  })
})
