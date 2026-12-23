// Final Field Scan audit: field notes (manual or photo-based, including any
// note written after an Experimental AI suggestion) never change official
// 6/6 progress, never complete an experiment, and never appear in the teacher
// results file. The AI answer itself is never saved, so the only thing Field
// Scan can write is a field observation record; this proves that record is
// inert for official progress and teacher results.
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../data/db'
import { putRecord } from '../data/records'
import type { ClassRecord } from '../data/schema'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'
import { experimentDefFor } from '../content/experimentDefs'
import { saveExperimentSession } from '../data/experimentSessions'
import { saveFieldObservation } from '../data/fieldObservations'
import { loadTaskProjection } from '../data/tasks'
import { completeOfficially } from '../test/completionKit'
import { parseResultFile } from './contracts'
import { buildStudentResultText, createClassProfile } from './service'
import type { FieldObservationRecord } from '../tasks/fieldObservation'

const classRecord: Omit<ClassRecord, 'schemaVersion'> = {
  id: 'class-fs-audit', name: 'Year 9', nicknames: ['Ama'], experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: true, createdAt: 1,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const note = (profileId: string, over: Partial<FieldObservationRecord>): FieldObservationRecord => ({
  version: 2, id: 'obs', profileId, taskId: 'field:visible-corrosion', tags: ['visible-corrosion'],
  provenance: 'field-manual', description: 'Orange flakes on the gate.', confirmed: true,
  relatedExperimentId: 'corrosion-exposure', photo: null, classification: null, createdAt: 5, ...over,
})

describe('Field Scan cannot change official progress or teacher results', () => {
  it('field notes for every linked experiment leave 6/6 and the results file unchanged', async () => {
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    // One genuinely completed official lab so the file is not trivially empty.
    await saveExperimentSession(profile.id, completeOfficially(experimentDefFor('fruit-juice-objective')!, { predict: 'sample' }), db)

    const before = await loadTaskProjection(profile.id, db)
    const fileBefore = parseResultFile(await buildStudentResultText(profile.id, db, 42))

    const marker = 'FIELD-NOTE-MARKER'
    let i = 0
    for (const relatedExperimentId of OFFICIAL_EXPERIMENT_IDS) {
      for (const provenance of ['field-manual', 'field-photo'] as const) {
        await saveFieldObservation(note(profile.id, { id: `obs-${i++}`, relatedExperimentId, provenance, description: `${marker} ${relatedExperimentId}` }), db)
      }
    }

    const after = await loadTaskProjection(profile.id, db)
    expect(after.official).toEqual(before.official)
    expect(after.official.completed).toBe(1)
    expect(after.tasks.filter((t) => t.category === 'official').map((t) => [t.id, t.status]))
      .toEqual(before.tasks.filter((t) => t.category === 'official').map((t) => [t.id, t.status]))

    const text = await buildStudentResultText(profile.id, db, 42)
    expect(text).not.toContain(marker)
    expect(text).not.toMatch(/fieldObservation|classification|suggest/i)
    const fileAfter = parseResultFile(text)
    expect(fileAfter.ok && fileBefore.ok).toBe(true)
    if (fileAfter.ok && fileBefore.ok) {
      expect({ ...fileAfter.value, resultId: '' }).toEqual({ ...fileBefore.value, resultId: '' })
    }
  })

  it('the record contract refuses a saved AI answer (classification slot stays null)', async () => {
    await expect(saveFieldObservation(note('explore', {
      provenance: 'field-photo',
      classification: { label: 'possible-corrosion' } as unknown as FieldObservationRecord['classification'],
    }), db)).rejects.toThrow()
  })
})
