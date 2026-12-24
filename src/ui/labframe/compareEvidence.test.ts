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
import { clearAllData, exportBackup, parseBackup, restoreBackup } from '../../data/backup'
import { unsavedCompareKey } from '../../data/unsavedWork'
import { db } from '../../data/db'
import { loadExperimentSession, saveExperimentSession } from '../../data/experimentSessions'
import { putRecord } from '../../data/records'
import type { ClassRecord } from '../../data/schema'
import { parseResultFile } from '../../classroom/contracts'
import { buildStudentResultText, createClassProfile } from '../../classroom/service'
import { evaluateCompletion } from '../../sim/completion'
import { initialExperimentState } from '../../sim/experiment'
import { completeOfficially, passExplanation } from '../../test/completionKit'
import { saveComparison } from './compareModel'
import { STEEL_WOOL_MEDIA } from './steelWoolView'

const def = experimentDefFor('corrosion-exposure')!
const exp = experiments.find((e) => e.id === 'corrosion-exposure')!
const notes = {
  initial: ['TEST: cup 1 grey', 'TEST: cup 2 grey', 'TEST: cup 3 grey', ''],
  'five-minutes': ['TEST: cup 1 same', '', 'TEST: cup 3 same', 'TEST: cup 4 fizz'],
  'fifteen-twenty': ['TEST: cup 1 clear', 'TEST: cup 2 cloudy', '', 'TEST: cup 4 orange'],
}
const saved = () =>
  saveComparison(def, initialExperimentState(def), STEEL_WOOL_MEDIA, 'peroxideSalt', notes, 15, { 'fifteen-twenty': [true, true, true, true] })!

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
    expect(entry.prediction).toBe('Hydrogen peroxide + salt')
    expect(entry.conditions.map((c) => c.conditionId)).toEqual(['water', 'saltWater', 'peroxide', 'peroxideSalt'])
    expect(entry.conditions.map((c) => c.notes.map((n) => n.text))).toEqual([
      ['TEST: cup 1 grey', 'TEST: cup 1 same', 'TEST: cup 1 clear'],
      ['TEST: cup 2 grey', 'TEST: cup 2 cloudy'],
      ['TEST: cup 3 grey', 'TEST: cup 3 same'],
      ['TEST: cup 4 fizz', 'TEST: cup 4 orange'],
    ])
    // The 15–20-minute note (last in each cup) is listed exactly like the earlier notes.
    // "Could not tell" is kept as the learner's honest answer, not as invented text.
    expect(entry.ownNotes).toBe(12)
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
    // Four liquids × (three notes + the 15–20-minute reading): the new note counts like the others.
    expect(before?.evidence).toEqual({ met: 16, required: 16 })

    await saveExperimentSession(profile.id, passExplanation(def, saved()), db)
    expect(await result()).toMatchObject({ completed: true, predictionChoice: 'peroxideSalt' })
  })

  it('teacher results: work completed before the 15–20-minute note keeps completed and every requirement met', async () => {
    // Exp1 as it was before rules version 2 (no 15–20 note, no stamp): what older devices saved.
    const oldDef = {
      ...def,
      channels: def.channels.filter((c) => c.id !== 'fifteen-twenty-look'),
      completion: {
        ...def.completion,
        rulesVersion: undefined,
        conditions: def.completion.conditions.map((c) => ({ ...c, evidence: c.evidence.filter((e) => e.channelId !== 'fifteen-twenty-look') })),
      },
    }
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    await saveExperimentSession(profile.id, completeOfficially(oldDef), db)
    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 99))
    expect(parsed.ok).toBe(true)
    const exp1 = parsed.ok ? parsed.value.experiments.find((e) => e.experimentId === 'corrosion-exposure') : undefined
    expect(exp1).toMatchObject({ completed: true, mastered: true, evidence: { met: 16, required: 16 } })
  })

  it('Load saved progress and clearing data remove an unfinished comparison, so it cannot reappear (regression)', async () => {
    const items = new Map<string, string>()
    const stub = {
      get length() { return items.size },
      key: (i: number) => [...items.keys()][i] ?? null,
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
      clear: () => items.clear(),
    }
    const had = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
    Object.defineProperty(globalThis, 'sessionStorage', { value: stub, configurable: true })
    try {
      await putRecord('profiles', { id: 'explore', nickname: 'Explorer', classId: null, createdAt: 1 })
      await saveExperimentSession('explore', saved())
      const parsed = parseBackup(await exportBackup(db))
      items.set(unsavedCompareKey('explore'), '{"step":"watch"}')
      items.set('other-key', 'kept')
      if (parsed.ok) await restoreBackup(parsed.backup, db)
      expect(items.has(unsavedCompareKey('explore'))).toBe(false)
      expect(items.get('other-key')).toBe('kept')
      items.set(unsavedCompareKey('student:c1:ama'), '{}')
      await clearAllData(db)
      expect([...items.keys()]).toEqual(['other-key'])
    } finally {
      if (had) Object.defineProperty(globalThis, 'sessionStorage', had)
      else delete (globalThis as { sessionStorage?: unknown }).sessionStorage
    }
  })
})
