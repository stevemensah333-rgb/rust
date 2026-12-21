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
  it('buildStudentResultText carries completed Exp3 evidence with first-try explanation status', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('fruit-juice-objective')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'sampleStrip', value: 'Mg' })
    act({ type: 'setVariable', id: 'clipsAttached', value: true })
    act({ type: 'setVariable', id: 'leadOrientation', value: 'guide' })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'sample' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    // One wrong answer (with its misconception feedback) then all correct: retries recorded, not first-try.
    act({ type: 'answerExplain', answer: ['juice-makes-voltage'] })
    for (const ans of [
      ['different-potentials'],
      ['ions-loop'],
      ['anode-to-cathode'],
      ['anode-gives', 'wire-carries', 'cathode-receives'],
      ['sign-flips'],
      ['no-circuit'],
      ['ocv'],
      ['zinc-sacrifices'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 99))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'fruit-juice-objective') : undefined
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'correct', explanationAttempts: 9, explanationFirstTryAll: false })
    // The learner's first prediction and the item missed on the first try travel with the evidence.
    expect(exp?.predictionChoice).toBe('sample')
    expect(exp?.firstTryMisses).toEqual(['fruit-juice-why-difference'])
  })

  it('carries a completed Exp1 session with first-try prediction and explanation', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('corrosion-exposure')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'medium', value: 'peroxideSalt' })
    act({ type: 'setSimulatedMinutes', minutes: 1440 })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'peroxideSalt' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    for (const ans of [
      ['acme-correct'],
      ['both-on-wool'],
      ['obs-then-interp'],
      ['pattern-correct'],
      ['ions-conduct'],
      ['bubbles-not-proof'],
      ['protect-dry-barrier'],
      ['qualitative'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 100))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'corrosion-exposure') : undefined
    expect(exp).toMatchObject({ completed: true, predictionGrade: 'correct', explanationAttempts: 8, explanationFirstTryAll: true })
    expect(exp?.reflection).toBeUndefined()
    expect(exp?.predictionChoice).toBe('peroxideSalt')
    // Nothing missed on the first try, so the field is omitted rather than empty.
    expect(exp?.firstTryMisses).toBeUndefined()
  })

  it('carries a completed Exp4 session: wrong first prediction, clean explanation, reflection kept', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('poly-coat')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'sample', value: 'bare' })
    act({ type: 'setVariable', id: 'environment', value: 'strongAcid' })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'water' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    for (const ans of [
      ['oxide-film'],
      ['layers-differ'],
      ['obs-dulled'],
      ['slow-disturb'],
      ['amphoteric'],
      ['hydrogen'],
      ['polymer-resists'],
      ['copper-deposit'],
      ['ph-not-everything'],
      ['protect-intact-maintain'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    act({ type: 'setReflection', text: 'The liner stayed behind, even in strong acid.' })
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 101))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'poly-coat') : undefined
    expect(exp).toMatchObject({
      completed: true,
      predictionGrade: 'incorrect',
      explanationAttempts: 10,
      explanationFirstTryAll: true,
      reflection: 'The liner stayed behind, even in strong acid.',
    })
  })

  it('carries a completed Exp2 session: correct prediction, one first-try quiz miss recorded', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('mr-copper-miss-sulfate')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'specimenMetal', value: 'Zn' })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'deposit' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    // The redox item is missed first try, then answered correctly: the miss must travel.
    for (const ans of [
      ['order'],
      ['copper-alone'],
      ['both-change'],
      ['ions-leave'],
      ['film-delays'],
      ['copper-not-rust'],
      ['near-copper-rate'],
      ['mg', 'al', 'zn', 'fe', 'sn', 'pb'],
      ['different-ranking'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    act({ type: 'setReflection', text: 'Dark copper coat on the zinc; the iron one is not rust either.' })
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 102))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'mr-copper-miss-sulfate') : undefined
    expect(exp).toMatchObject({
      completed: true,
      predictionGrade: 'correct',
      explanationAttempts: 9,
      explanationFirstTryAll: false,
      reflection: 'Dark copper coat on the zinc; the iron one is not rust either.',
    })
    expect(exp?.predictionChoice).toBe('deposit')
    expect(exp?.firstTryMisses).toEqual(['displacement-redox'])
  })

  it('carries a completed Exp6 session: correct plating prediction, one first-try quiz miss recorded', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('silver-pennies')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'circuitMode', value: 'correct' })
    act({ type: 'setSimulatedMinutes', minutes: 60 })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'zinc-coating-on-penny' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    // The cathode item is missed first try ("copper becomes silver"), then corrected: the miss must travel.
    for (const ans of [
      ['zn-anode-penny-cathode'],
      ['copper-becomes-silver'],
      ['zinc-ions-reduced'],
      ['zinc-oxidised'],
      ['source-drives-electrolysis'],
      ['reversed-arrangement', 'no-power-control', 'incomplete-circuit'],
      ['zinc-coating-copper-underneath'],
      ['guide-example-duller-not-thickness'],
      ['hydrogen-may-occur'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    act({ type: 'setReflection', text: 'Silver-coloured zinc on copper — the penny itself is still copper underneath.' })
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 103))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'silver-pennies') : undefined
    expect(exp).toMatchObject({
      completed: true,
      predictionGrade: 'correct',
      explanationAttempts: 9,
      explanationFirstTryAll: false,
      reflection: 'Silver-coloured zinc on copper — the penny itself is still copper underneath.',
    })
    expect(exp?.predictionChoice).toBe('zinc-coating-on-penny')
    expect(exp?.firstTryMisses).toEqual(['silver-pennies-cathode'])
  })

  it('carries a completed Exp5 session: contact prediction right, one first-try quiz miss recorded', async () => {
    const [{ experimentReducer, initialExperimentState }, { experimentDefFor }, { saveExperimentSession }] = await Promise.all([
      import('../sim/experiment'),
      import('../content/experimentDefs'),
      import('../data/experimentSessions'),
    ])
    const def = experimentDefFor('quick-silver')!
    await putRecord('classes', classRecord)
    const profile = await createClassProfile({ classroom: { ...classRecord, schemaVersion: 2 }, nickname: 'Ama', copyExploreProgress: false })

    let state = initialExperimentState(def)
    const act = (a: Parameters<typeof experimentReducer>[1]) => {
      state = experimentReducer(state, a, def)
    }
    act({ type: 'setVariable', id: 'arrangement', value: 'contact' })
    act({ type: 'setSimulatedMinutes', minutes: 10 })
    act({ type: 'next' })
    act({ type: 'predict', choiceId: 'tarnish-lifts' })
    act({ type: 'next' })
    act({ type: 'next' })
    act({ type: 'next' })
    expect(state.phase).toBe('explain')
    // The reduction item is missed first try ("bulk silver removed"), then corrected: the miss must travel.
    for (const ans of [
      ['path-complete'],
      ['bulk-silver-removed'],
      ['compound-reduced'],
      ['aluminium-oxidised'],
      ['control-shows-path-needed'],
      ['professional-assessment'],
    ]) {
      act({ type: 'answerExplain', answer: ans })
    }
    expect(state.phase).toBe('complete')
    act({ type: 'setReflection', text: 'The tarnish compound changed back to silver; the aluminium darkened instead of scrubbing.' })
    await saveExperimentSession(profile.id, state, db)

    const parsed = parseResultFile(await buildStudentResultText(profile.id, db, 104))
    expect(parsed.ok).toBe(true)
    const exp = parsed.ok ? parsed.value.experiments?.find((e) => e.experimentId === 'quick-silver') : undefined
    expect(exp).toMatchObject({
      completed: true,
      predictionGrade: 'correct',
      explanationAttempts: 6,
      explanationFirstTryAll: false,
      reflection: 'The tarnish compound changed back to silver; the aluminium darkened instead of scrubbing.',
    })
    expect(exp?.predictionChoice).toBe('tarnish-lifts')
    expect(exp?.firstTryMisses).toEqual(['quick-silver-reduction'])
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
