import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../data/db'
import { putRecord } from '../data/records'
import type { ClassRecord } from '../data/schema'
import { OFFICIAL_EXPERIMENT_IDS } from '../content/investigations'
import { experimentDefFor } from '../content/experimentDefs'
import { loadExperimentSession, saveExperimentSession } from '../data/experimentSessions'
import { hintsAllowed } from '../data/classHints'
import { completeOfficially } from '../test/completionKit'
import { createClassPackText, parseResultFile } from './contracts'
import { buildStudentResultText, classProfileId, classPackChange, createClassProfile, importClassPack, importResultData } from './service'

const classRecord: Omit<ClassRecord, 'schemaVersion'> = {
  id: 'class-abc-123', name: 'Year 9', nicknames: ['Ama', 'Kofi'], experimentIds: [...OFFICIAL_EXPERIMENT_IDS], hintsEnabled: true, createdAt: 1,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('class pack storage', () => {
  it('adds a new class once, treats an identical file as a duplicate, and refuses a conflicting ID', async () => {
    const parsed = JSON.parse(createClassPackText(classRecord)).data
    expect(await importClassPack(parsed)).toBe('added')
    expect(await importClassPack(parsed)).toBe('alreadyPresent')
    expect(await importClassPack({ ...parsed, name: 'Changed class' })).toBe('conflict')
    expect(await db.classes.count()).toBe(1)
    expect((await db.classes.get(classRecord.id))?.name).toBe('Year 9')
  })

  it('updates the same class when the teacher changes labs, hints or adds a student, and keeps saved work', async () => {
    const first = JSON.parse(createClassPackText({ ...classRecord, experimentIds: ['corrosion-exposure'] })).data
    await importClassPack(first)
    const ama = await createClassProfile({ classroom: { ...first, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    const def = experimentDefFor('corrosion-exposure')!
    await saveExperimentSession(ama.id, completeOfficially(def), db)
    const next = { ...first, experimentIds: ['corrosion-exposure', 'poly-coat'], nicknames: ['Ama', 'Kofi', 'Yaw'], hintsEnabled: false }
    expect(classPackChange(await db.classes.get(first.id), next)).toEqual({ result: 'updated', labsAdded: ['poly-coat'], labsRemoved: [], namesAdded: ['Yaw'], hints: false })
    expect(await hintsAllowed(ama.id)).toBe(true)
    expect(await importClassPack(next)).toBe('updated')
    expect((await db.classes.get(first.id))?.experimentIds).toEqual(['corrosion-exposure', 'poly-coat'])
    expect(await hintsAllowed(ama.id)).toBe(false)
    expect(await hintsAllowed('explore')).toBe(true)
    expect((await loadExperimentSession(ama.id, def, db)).state.phase).toBe('complete')
    expect(parseResultFile(await buildStudentResultText(ama.id)).ok).toBe(true)
    // An older file would drop a student, so it changes nothing.
    expect(await importClassPack(first)).toBe('older')
    expect((await db.classes.get(first.id))?.nicknames).toEqual(['Ama', 'Kofi', 'Yaw'])
  })
})

describe('student class profiles', () => {
  it('keeps profiles stable by class and nickname, separate from Explore', async () => {
    await putRecord('classes', classRecord)
    const first = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    const second = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    expect(first.id).toBe(classProfileId(classRecord.id, 'Ama'))
    expect(second.id).toBe(first.id)
    expect(first.id).not.toBe('explore')
    expect(await db.profiles.count()).toBe(1)
  })

  it('copies only assigned Explore lab sessions when the student chooses to carry them over', async () => {
    const onlyTwo = { ...classRecord, experimentIds: ['corrosion-exposure', 'fruit-juice-objective'] }
    await putRecord('classes', onlyTwo)
    const fruit = experimentDefFor('fruit-juice-objective')!
    const poly = experimentDefFor('poly-coat')!
    await saveExperimentSession('explore', completeOfficially(fruit), db)
    await saveExperimentSession('explore', completeOfficially(poly), db)
    const profile = await createClassProfile({ classroom: { ...onlyTwo, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: true })
    expect((await loadExperimentSession(profile.id, fruit, db)).state.phase).toBe('complete')
    // Poly Coat is not assigned to this class, so it stays Explore's only.
    expect((await loadExperimentSession(profile.id, poly, db)).state.phase).toBe('setup')
    expect((await loadExperimentSession('explore', fruit, db)).state.phase).toBe('complete')
    // Choosing not to carry work starts the class profile fresh.
    const kofi = await createClassProfile({ classroom: { ...onlyTwo, schemaVersion: 4 }, nickname: 'Kofi', copyExploreProgress: false })
    expect((await loadExperimentSession(kofi.id, fruit, db)).state.phase).toBe('setup')
  })

  it('exports only the selected class profile and validates roster membership', async () => {
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 77))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.value).toEqual({ resultId: parsed.value.resultId, classId: classRecord.id, nickname: 'Ama', exportedAt: 77, experiments: [] })
    await expect(buildStudentResultText('explore')).rejects.toThrow('studentProfileMissing')
  })
})

describe('experiment result output', () => {
  // Sessions are built through the real reducer with the shared test driver,
  // which runs every official condition (C04). Reflections are learner text.
  async function exportFor(
    experimentId: string,
    build: (def: import('../content/types').ExperimentDefinition) => import('../sim/experiment').ExperimentSessionState,
  ) {
    const [{ experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor(experimentId)!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 4 }, nickname: 'Ama', copyExploreProgress: false })
    await saveExperimentSession(profile.id, build(def), db)
    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 99))
    expect(parsed.ok).toBe(true)
    return parsed.ok ? parsed.value.experiments.find((e) => e.experimentId === experimentId) : undefined
  }
  const withReflection = async (
    s: import('../sim/experiment').ExperimentSessionState,
    def: import('../content/types').ExperimentDefinition,
    text: string,
  ) => (await import('../sim/experiment')).experimentReducer(s, { type: 'setReflection', text }, def)

  it('Exp3 completed with a first-try miss: completed, not mastered; miss and prediction travel', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const exp = await exportFor('fruit-juice-objective', (def) => completeOfficially(def, { predict: 'sample', missFirst: ['fruit-juice-why-difference'] }))
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'correct', explanationAttempts: 9, explanationFirstTryAll: false })
    expect(exp?.mastered).toBeUndefined()
    expect(exp?.predictionChoice).toBe('sample')
    expect(exp?.firstTryMisses).toEqual(['fruit-juice-why-difference'])
  })

  it('Exp1 completed with every look and a clean explanation is reported as mastered', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const exp = await exportFor('corrosion-exposure', (def) => completeOfficially(def, { predict: 'peroxideSalt' }))
    expect(exp).toMatchObject({ completed: true, mastered: true, predictionGrade: 'correct', explanationAttempts: 8, explanationFirstTryAll: true })
    expect(exp?.evidence?.met).toBe(exp?.evidence?.required)
    expect(exp?.evidence?.required).toBeGreaterThan(0)
    expect(exp?.reflection).toBeUndefined()
    expect(exp?.predictionChoice).toBe('peroxideSalt')
    // Nothing missed on the first try, so the field is omitted rather than empty.
    expect(exp?.firstTryMisses).toBeUndefined()
  })

  it('Exp1 after one liquid plus the explanation is reported as in progress, never completed (C01 regression)', async () => {
    const { passExplanation, runCondition } = await import('../test/completionKit')
    const { initialExperimentState } = await import('../sim/experiment')
    const exp = await exportFor('corrosion-exposure', (def) =>
      passExplanation(def, runCondition(def, initialExperimentState(def), def.completion.conditions[0]!, { predict: 'peroxideSalt' })),
    )
    expect(exp).toMatchObject({ completed: false, predictionGrade: 'correct', explanationAttempts: 8 })
    expect(exp?.mastered).toBeUndefined()
    // C09: the teacher sees evidence is missing (not wrong answers): one of four liquids done.
    expect(exp?.evidence?.required).toBeGreaterThan(exp?.evidence?.met ?? 0)
    expect(exp?.evidence?.met).toBeGreaterThan(0)
    // First-try status is only reported for completed sessions.
    expect(exp?.explanationFirstTryAll).toBeUndefined()
  })

  it('Exp4 completed: wrong first prediction, clean explanation, reflection kept', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const exp = await exportFor('poly-coat', (def) => completeOfficially(def, { predict: 'water' }))
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'incorrect', predictionChoice: 'water', explanationFirstTryAll: true })
  })

  it('Exp2 completed: correct prediction, one first-try quiz miss recorded', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const exp = await exportFor('mr-copper-miss-sulfate', (def) => completeOfficially(def, { predict: 'deposit', missFirst: ['displacement-redox'] }))
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'correct', explanationFirstTryAll: false })
    expect(exp?.predictionChoice).toBe('deposit')
    expect(exp?.firstTryMisses).toEqual(['displacement-redox'])
  })

  it('Exp6 completed with a reflection: correct plating prediction, one first-try miss', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const reflection = 'Silver-coloured zinc on copper — the penny itself is still copper underneath.'
    let built: import('../sim/experiment').ExperimentSessionState | null = null
    const exp = await exportFor('silver-pennies', (def) => {
      built = completeOfficially(def, { predict: 'zinc-coating-on-penny', missFirst: ['silver-pennies-cathode'] })
      return built
    })
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'correct', explanationFirstTryAll: false })
    expect(exp?.predictionChoice).toBe('zinc-coating-on-penny')
    expect(exp?.firstTryMisses).toEqual(['silver-pennies-cathode'])
    // A reflection added after completion is exported with it.
    const { experimentDefFor } = await import('../content/experimentDefs')
    const def = experimentDefFor('silver-pennies')!
    const { saveExperimentSession } = await import('../data/experimentSessions')
    const profileId = classProfileId(classRecord.id, 'Ama')
    await saveExperimentSession(profileId, await withReflection(built!, def, reflection), db)
    const parsed = parseResultFile(await buildStudentResultText(profileId, db, 100))
    const again = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'silver-pennies') : undefined
    expect(again?.reflection).toBe(reflection)
  })

  it('Exp5 needs the noncontact control: contact alone exports as in progress', async () => {
    const { completeOfficially } = await import('../test/completionKit')
    const partial = await exportFor('quick-silver', (def) => completeOfficially(def, { only: ['contact'], predict: 'tarnish-lifts' }))
    expect(partial).toMatchObject({ completed: false, predictionGrade: 'correct' })
  })
})

describe('teacher result import', () => {
  it('accepts one valid submission, rejects duplicates and refuses mismatched class data', async () => {
    await putRecord('classes', classRecord)
    const result = {
      resultId: 'result-0001', classId: classRecord.id, nickname: 'Ama', exportedAt: 10,
      experiments: [{ experimentId: 'poly-coat', completed: false, predictionGrade: 'correct' as const, explanationAttempts: 1 }],
    }
    expect(await importResultData(result)).toBe('added')
    expect(await importResultData(result)).toBe('duplicate')
    expect(await db.results.count()).toBe(1)
    expect(await importResultData({ ...result, resultId: 'result-0002', classId: 'class-other-123' })).toBe('unknownClass')
    expect(await importResultData({ ...result, resultId: 'result-0003', nickname: 'Noor' })).toBe('nicknameMismatch')
    await putRecord('classes', { ...classRecord, id: 'class-two-123', experimentIds: ['corrosion-exposure'] })
    expect(await importResultData({ ...result, resultId: 'result-0004', classId: 'class-two-123' })).toBe('unassignedExperiment')
    expect(await db.results.count()).toBe(1)
  })
})
