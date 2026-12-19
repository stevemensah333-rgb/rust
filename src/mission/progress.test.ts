import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { missions } from '../content/missions'
import { db } from '../data/db'
import { initialState, missionReducer, type MissionState } from './flow'
import {
  fromCheckpoint,
  isTutorialDone,
  loadMission,
  markTutorialDone,
  saveMission,
  toCheckpoint,
} from './progress'

const mission = missions.find((m) => m.id === 'shipyard')
if (!mission) throw new Error('shipyard mission missing')

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const busy: MissionState = {
  ...initialState(mission, true),
  step: 'predict',
  pair: ['Fe', 'Cu'],
  prediction: 'Fe',
  predictionGrade: 'right',
  dialYears: 12,
  predictions: [{ questionId: 'shipyard-anode', correct: true }],
}

describe('mission progress', () => {
  it('round-trips a state through save and load', async () => {
    await saveMission('explore', busy, 0)
    const { state, damaged } = await loadMission('explore', mission)
    expect(damaged).toBe(false)
    expect(state).toEqual(busy)
    expect((await db.progress.get('explore:shipyard'))?.status).toBe('in-progress')
  })

  it('round-trips the reflection text', async () => {
    const withWords: MissionState = { ...busy, reflection: 'The zinc disappeared first.' }
    await saveMission('explore', withWords, 0)
    const { state, damaged } = await loadMission('explore', mission)
    expect(damaged).toBe(false)
    expect(state.reflection).toBe('The zinc disappeared first.')
  })

  it('a checkpoint saved before reflection existed loads with an empty reflection', () => {
    const { reflection: _dropped, ...rest } = busy
    const legacy = { version: 2, explainQuestionIds: mission.explainQuestionIds, state: rest }
    expect(fromCheckpoint(legacy, mission)?.reflection).toBe('')
  })

  it('a checkpoint with a non-string reflection is damaged, not silently kept', () => {
    const raw = { version: 2, explainQuestionIds: mission.explainQuestionIds, state: { ...busy, reflection: 42 } }
    expect(fromCheckpoint(raw, mission)).toBeNull()
  })

  it('loads a result saved before anode life was recorded, as not recorded', () => {
    const old = { lossUm: 10, level: 0.01, survives: true, failedAtYears: null, cost: 80, withinBudget: true }
    const state = fromCheckpoint({ version: 1, state: { ...busy, step: 'outcome', outcome: old } }, mission)
    expect(state?.outcome).toEqual({ ...old, anodesRanOutAtYears: null })
  })

  describe('explain questions changing between versions of the content', () => {
    const ids = mission.explainQuestionIds
    // A version-1 checkpoint, as milestone 4 wrote it: no question ids, a record by position.
    const v1 = (state: Record<string, unknown>) => ({ version: 1, state: { ...busy, ...state } })
    const putOld = (checkpoint: unknown, status = 'in-progress', stars = 0) =>
      db.progress.put({
        id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: status as 'in-progress',
        stars: stars as 0, checkpoint, predictions: [], updatedAt: 1, schemaVersion: 1,
      })

    it('saves the question ids with the record (checkpoint version 2)', () => {
      const c = toCheckpoint(busy)
      expect(c.version).toBe(2)
      expect(c.explainQuestionIds).toEqual(ids)
    })

    it('a version-1 checkpoint loads unchanged when the questions are the same', () => {
      const old = v1({ step: 'fix', explainIndex: 1, explainFirstTry: [true, false], explainDone: true })
      expect(fromCheckpoint(old, mission)).toEqual({ ...busy, step: 'fix', explainIndex: 1, explainFirstTry: [true, false], explainDone: true })
    })

    it('loads old progress after a question is added: kept answers stay, the new question starts fresh', async () => {
      const grown = { ...mission, explainQuestionIds: [...ids, 'shipyard-new-question'] }
      await putOld(v1({ step: 'payoff', explainIndex: 1, explainFirstTry: [true, false], explainDone: true,
        outcome: { lossUm: 1, level: 0, survives: true, failedAtYears: null, cost: 80, withinBudget: true } }), 'solved', 2)
      const { state, damaged } = await loadMission('explore', grown)
      expect(damaged).toBe(false)
      expect(state.step).toBe('payoff')
      expect(state.explainFirstTry).toEqual([true, false, true])
      expect((await db.progress.get('explore:shipyard'))?.status).toBe('solved')
    })

    it('loads old progress after a question is removed: the record shrinks to the questions left', async () => {
      const shrunk = { ...mission, explainQuestionIds: [ids[1]!] }
      await putOld(v1({ step: 'fix', explainIndex: 1, explainFirstTry: [true, false], explainDone: true }))
      const { state, damaged } = await loadMission('explore', shrunk)
      expect(damaged).toBe(false)
      expect(state.explainFirstTry).toEqual([false])
      expect(state.explainIndex).toBe(0)
    })

    it('mid-explain on a question that was removed: resumes at the first question not yet answered', () => {
      const reordered = { ...mission, explainQuestionIds: [ids[0]!, 'shipyard-new-question'] }
      // On question 2 (the electrons one) with question 1 answered; then question 2 is replaced.
      const state = fromCheckpoint(v1({ step: 'explain', explainIndex: 1, explainFirstTry: [true, true], hint: 'old hint' }), reordered)
      expect(state).toMatchObject({ step: 'explain', explainIndex: 1, explainFirstTry: [true, true], hint: null })
    })

    it('mid-explain with a new question added before: resumes there, so no question is skipped', () => {
      const moved = { ...mission, explainQuestionIds: ['shipyard-new-question', ids[0]!, ids[1]!] }
      const state = fromCheckpoint(v1({ step: 'explain', explainIndex: 1, explainFirstTry: [true, false], hint: 'h' }), moved)
      expect(state).toMatchObject({ step: 'explain', explainIndex: 0, explainFirstTry: [true, true, false], hint: null })
    })

    it('mid-explain with a new question added after: stays on the same question with its hint', () => {
      const grown = { ...mission, explainQuestionIds: [ids[0]!, ids[1]!, 'shipyard-new-question'] }
      const state = fromCheckpoint(v1({ step: 'explain', explainIndex: 1, explainFirstTry: [true, false], hint: 'h' }), grown)
      expect(state).toMatchObject({ step: 'explain', explainIndex: 1, explainFirstTry: [true, false, true], hint: 'h' })
    })
  })

  it('starts at the brief when there is no record', async () => {
    const { state, damaged } = await loadMission('explore', mission)
    expect(damaged).toBe(false)
    expect(state).toEqual(initialState(mission, false))
  })

  it('never saves an animation step: a dive is saved as observe', async () => {
    const dive: MissionState = { ...busy, step: 'dive' }
    expect(toCheckpoint(dive).state.step).toBe('observe')
    expect(toCheckpoint({ ...busy, step: 'run' }).state.step).toBe('run')
    await saveMission('explore', dive, 0)
    expect((await loadMission('explore', mission)).state.step).toBe('observe')
  })

  it.each([
    ['unknown version', { version: 99, state: busy }],
    ['missing fields', { version: 1, state: { missionId: 'shipyard', step: 'brief' } }],
    ['unknown step', { version: 1, state: { ...busy, step: 'bogus' } }],
    ['wrong mission', { version: 1, state: { ...busy, missionId: 'other' } }],
    ['wrong field type', { version: 1, state: { ...busy, dialYears: 'x' } }],
    ['bad metal', { version: 1, state: { ...busy, prediction: 'Au' } }],
    ['not an object', 'x'],
    ['outcome step with no outcome', { version: 1, state: { ...busy, step: 'outcome', outcome: null } }],
    ['payoff step with no outcome', { version: 1, state: { ...busy, step: 'payoff', outcome: null } }],
    ['payoff step with a failed fix', { version: 1, state: { ...busy, step: 'payoff', outcome: { lossUm: 1200, level: 1, survives: false, failedAtYears: 15, anodesRanOutAtYears: null, cost: 0, withinBudget: true } } }],
    ['explain index past the last question', { version: 1, state: { ...busy, step: 'explain', explainIndex: 2 } }],
    ['negative explain index', { version: 1, state: { ...busy, step: 'explain', explainIndex: -1 } }],
    ['explain record of the wrong length', { version: 1, state: { ...busy, explainFirstTry: [true] } }],
    ['predict step with no pair', { version: 1, state: { ...busy, step: 'predict', pair: null } }],
    ['run step with no pair', { version: 1, state: { ...busy, step: 'run', pair: null } }],
    ['observe step with no pair', { version: 1, state: { ...busy, step: 'observe', pair: null } }],
    ['dive step with no pair', { version: 1, state: { ...busy, step: 'dive', pair: null } }],
    ['explain step with no pair', { version: 1, state: { ...busy, step: 'explain', pair: null } }],
  ])('resumes from a damaged checkpoint (%s) at the brief, and says so', async (_n, checkpoint) => {
    expect(fromCheckpoint(checkpoint, mission)).toBeNull()
    await markTutorialDone('explore')
    await db.progress.put({
      id: 'explore:shipyard', profileId: 'explore', missionId: 'shipyard', status: 'in-progress',
      stars: 0, checkpoint, predictions: [], updatedAt: 1, schemaVersion: 1,
    })
    const { state, damaged } = await loadMission('explore', mission)
    expect(damaged).toBe(true)
    expect(state.step).toBe('brief')
    expect(state.tutorialDone).toBe(true)
  })

  it('marks the mission solved and keeps its stars once the payoff is reached', async () => {
    await saveMission('explore', { ...busy, step: 'payoff' }, 3)
    let rec = await db.progress.get('explore:shipyard')
    expect(rec).toMatchObject({ status: 'solved', stars: 3 })
    // A later, weaker save never downgrades.
    await saveMission('explore', { ...busy, step: 'setup' }, 1)
    rec = await db.progress.get('explore:shipyard')
    expect(rec).toMatchObject({ status: 'solved', stars: 3 })
  })

  it('saves stars only once the mission is solved', async () => {
    await saveMission('explore', { ...busy, step: 'outcome' }, 3)
    expect(await db.progress.get('explore:shipyard')).toMatchObject({ status: 'in-progress', stars: 0 })
    await saveMission('explore', { ...busy, step: 'payoff' }, 3)
    expect(await db.progress.get('explore:shipyard')).toMatchObject({ status: 'solved', stars: 3 })
  })

  it('keeps the tutorial flag per profile', async () => {
    expect(await isTutorialDone('a')).toBe(false)
    await markTutorialDone('a')
    expect(await isTutorialDone('a')).toBe(true)
    expect(await isTutorialDone('b')).toBe(false)
  })

  it('overlapping saves never lose the solved flag', async () => {
    // Not awaited one by one: a payoff save, then Play again's fresh state straight after.
    await Promise.all([
      saveMission('explore', { ...busy, step: 'payoff' }, 2),
      saveMission('explore', { ...busy, step: 'setup' }, 0),
    ])
    expect(await db.progress.get('explore:shipyard')).toMatchObject({ status: 'solved', stars: 2 })
  })

  it('a state from the reducer survives a round trip', async () => {
    const s = missionReducer(initialState(mission, true), { type: 'next' }, mission)
    await saveMission('explore', s, 0)
    expect((await loadMission('explore', mission)).state).toEqual(s)
  })
})
