import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../data/db'
import { putRecord } from '../data/records'
import type { ClassRecord, MissionProgress } from '../data/schema'
import { createClassPackText, parseResultFile } from './contracts'
import { buildStudentResultText, classProfileId, createClassProfile, importClassPack, importResultData } from './service'

const classRecord: Omit<ClassRecord, 'schemaVersion'> = {
  id: 'class-abc-123', name: 'Year 9', nicknames: ['Ama', 'Kofi'], missionIds: ['shipyard'], hintsEnabled: true, createdAt: 1,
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
})

describe('student class profiles', () => {
  it('keeps profiles stable by class and nickname, separate from Explore', async () => {
    await putRecord('classes', classRecord)
    const first = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })
    const second = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })
    expect(first.id).toBe(classProfileId(classRecord.id, 'Ama'))
    expect(second.id).toBe(first.id)
    expect(first.id).not.toBe('explore')
    expect(await db.profiles.count()).toBe(1)
  })

  it('copies only assigned Explore progress when the student chooses to carry it over', async () => {
    await putRecord('classes', classRecord)
    const row: Omit<MissionProgress, 'schemaVersion'> = {
      id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: 'in-progress', stars: 0,
      checkpoint: { version: 2 }, predictions: [{ questionId: 'shipyard-anode', correct: false, answer: 'Cu' }], updatedAt: 2,
    }
    await putRecord('progress', row)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: true })
    expect(await db.progress.get(`${profile.id}:shipyard`)).toMatchObject({ profileId: profile.id, missionId: 'shipyard', predictions: row.predictions })
    expect(await db.progress.get('explore:shipyard')).toMatchObject({ profileId: 'explore' })
  })

  it('exports only the selected class profile and validates roster membership', async () => {
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })
    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 77))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.value).toMatchObject({ classId: classRecord.id, nickname: 'Ama', exportedAt: 77, missions: [{ missionId: 'shipyard', status: 'not-started' }] })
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
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })
    await saveExperimentSession(profile.id, build(def), db)
    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 99))
    expect(parsed.ok).toBe(true)
    return parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === experimentId) : undefined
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
      missions: [{ missionId: 'shipyard', status: 'solved' as const, stars: 2 as const, predictions: [{ questionId: 'shipyard-anode', correct: false, answer: 'Cu' as const }] }],
    }
    expect(await importResultData(result)).toBe('added')
    expect(await importResultData(result)).toBe('duplicate')
    expect(await db.results.count()).toBe(1)
    expect(await importResultData({ ...result, resultId: 'result-0002', classId: 'class-other-123' })).toBe('unknownClass')
    expect(await importResultData({ ...result, resultId: 'result-0003', nickname: 'Noor' })).toBe('nicknameMismatch')
    expect(await importResultData({ ...result, resultId: 'result-0004', missions: [{ ...result.missions[0]!, missionId: 'pipeline' }] })).toBe('unassignedMission')
    expect(await db.results.count()).toBe(1)
  })
})

describe('mission quiz result output', () => {
  it('exports first-try mission quiz misses from current and legacy v1 checkpoints', async () => {
    const [{ missionReducer, initialState }, { missions }, { toCheckpoint }] = await Promise.all([
      import('../mission/flow'),
      import('../content/missions'),
      import('../mission/progress'),
    ])
    const mission = missions.find((m) => m.id === 'shipyard')!
    let state = initialState(mission, true)
    state = missionReducer(state, { type: 'next' }, mission)
    state = missionReducer(state, { type: 'setPair', pair: ['Fe', 'Cu'] }, mission)
    state = missionReducer(state, { type: 'next' }, mission)
    state = missionReducer(state, { type: 'predict', metal: 'Fe' }, mission)
    state = missionReducer(state, { type: 'next' }, mission)
    state = missionReducer(state, { type: 'next' }, mission)
    expect(state.step).toBe('observe')
    state = missionReducer(state, { type: 'next' }, mission)
    expect(state.step).toBe('explain')
    state = missionReducer(state, { type: 'answer', choiceId: 'strong' }, mission)
    state = missionReducer(state, { type: 'answer', choiceId: 'active' }, mission)
    state = missionReducer(state, { type: 'answer', choiceId: 'wire' }, mission)
    expect(state).toMatchObject({ step: 'fix', explainDone: true, explainFirstTry: [false, true] })

    await putRecord('classes', classRecord)
    const cases = [
      { nickname: 'Ama', checkpoint: toCheckpoint(state) },
      // Legacy v1 checkpoints carry no question-id list; the shipyard ids are frozen in progress.ts.
      { nickname: 'Kofi', checkpoint: { version: 1, state: { ...state, step: 'fix' } } },
    ]
    for (const { nickname, checkpoint } of cases) {
      const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname, copyExploreProgress: false })
      await putRecord('progress', {
        id: `${profile.id}:shipyard`,
        profileId: profile.id,
        missionId: 'shipyard',
        status: 'in-progress' as const,
        stars: 0 as const,
        checkpoint,
        predictions: state.predictions,
        updatedAt: 5,
      })
      const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 120))
      expect(parsed.ok).toBe(true)
      const missionResult = parsed.ok ? parsed.value.missions[0] : undefined
      expect(missionResult).toMatchObject({
        quizCompleted: true,
        quizFirstTryAll: false,
        quizFirstTryMisses: ['shipyard-why-steel'],
        predictions: [{ questionId: 'shipyard-anode', correct: true, answer: 'Fe' }],
      })
    }
  })
})
