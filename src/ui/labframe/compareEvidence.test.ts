// Exp1 four-cup comparison: the saved evidence travels through the same
// paths as one-cup trials. Notebook, .rustcoast backup and teacher results
// all read the canonical session, so a saved comparison must look exactly
// like four ordinary trials there. Learner notes are labelled test text;
// nothing here asserts a scientific value.
import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { experiments } from '../../content/experiments'
import { OFFICIAL_EXPERIMENT_IDS } from '../../content/investigations'
import { labNotebookEntry } from '../../app/student/labNotebook'
import { exportBackup, parseBackup, restoreBackup } from '../../data/backup'
import { db } from '../../data/db'
import { loadExperimentSession, saveExperimentSession } from '../../data/experimentSessions'
import { putRecord } from '../../data/records'
import type { ClassRecord } from '../../data/schema'
import { parseResultFile } from '../../classroom/contracts'
import { buildStudentResultText, createClassProfile } from '../../classroom/service'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { passExplanation } from '../../test/completionKit'
import { saveComparison } from './compareModel'
import { STEEL_WOOL_MEDIA } from './steelWoolView'

const def = experimentDefFor('corrosion-exposure')!
const exp = experiments.find((e) => e.id === 'corrosion-exposure')!
const notes = {
  initial: ['TEST: cup 1 grey', 'TEST: cup 2 grey', 'TEST: cup 3 grey', ''],
  'five-minutes': ['TEST: cup 1 same', '', 'TEST: cup 3 same', 'TEST: cup 4 fizz'],
}
const saved = () => saveComparison(def, initialExperimentState(def), STEEL_WOOL_MEDIA, 'peroxideSalt', notes, 15)!

const classRecord: Omit<ClassRecord, 'schemaVersion'> = {
  id: 'class-exp1', name: 'Year 9', nicknames: ['Ama'], experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: true, createdAt: 1,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('a saved four-cup comparison is ordinary evidence', () => {
  it('the notebook lists each liquid with the learner’s own notes for that cup only', () => {
    const entry = labNotebookEntry(exp, def, saved())!
    expect(entry.status).toBe('attempted')
    expect(entry.prediction).toBe('Hydrogen peroxide + salt water')
    expect(entry.conditions.map((c) => c.conditionId)).toEqual(['water', 'saltWater', 'peroxide', 'peroxideSalt'])
    expect(entry.conditions.map((c) => c.notes.map((n) => n.text))).toEqual([
      ['TEST: cup 1 grey', 'TEST: cup 1 same'],
      ['TEST: cup 2 grey'],
      ['TEST: cup 3 grey', 'TEST: cup 3 same'],
      ['TEST: cup 4 fizz'],
    ])
    // "Could not tell" is kept as the learner's honest answer, not as invented text.
    expect(entry.ownNotes).toBe(8)
    expect(entry.stillNeeded).toEqual([])
    expect(entry.explanation).toBe('to-do')
  })

  it('survives a .rustcoast backup and restore unchanged', async () => {
    await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
    const state = saved()
    await saveExperimentSession('explore', state)
    const text = await exportBackup(db)
    await db.delete()
    await db.open()
    const parsed = parseBackup(text)
    expect(parsed.ok).toBe(true)
    if (parsed.ok) await restoreBackup(parsed.backup, db)
    const { state: back, damaged } = await loadExperimentSession('explore', def, db)
    expect(damaged).toBe(false)
    expect(back).toEqual(state)
    expect(evaluateCompletion(def, back).missing).toEqual([])
  })

  it('teacher results report the same evidence: all required, not complete until explained', async () => {
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    const result = async () => {
      const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 99))
      expect(parsed.ok).toBe(true)
      return parsed.ok ? parsed.value.experiments.find((e) => e.experimentId === 'corrosion-exposure') : undefined
    }
    await saveExperimentSession(profile.id, saved(), db)
    const before = await result()
    expect(before).toMatchObject({ completed: false, predictionChoice: 'peroxideSalt' })
    expect(before?.evidence?.met).toBe(before?.evidence?.required)

    await saveExperimentSession(profile.id, passExplanation(def, saved()), db)
    expect(await result()).toMatchObject({ completed: true, predictionChoice: 'peroxideSalt' })
  })
})
