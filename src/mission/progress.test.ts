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
  resetMission,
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

  it('loads a result saved before anode life was recorded, as not recorded', () => {
    const old = { lossUm: 10, level: 0.01, survives: true, failedAtYears: null, cost: 80, withinBudget: true }
    const state = fromCheckpoint({ version: 1, state: { ...busy, step: 'outcome', outcome: old } }, mission)
    expect(state?.outcome).toEqual({ ...old, anodesRanOutAtYears: null })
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
    ['wrong version', { version: 2, state: busy }],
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

  it('reset clears the experiment but keeps the tutorial flag', async () => {
    await markTutorialDone('explore')
    await saveMission('explore', busy, 0)
    await resetMission('explore', 'shipyard')
    expect(await isTutorialDone('explore')).toBe(true)
    const { state, damaged } = await loadMission('explore', mission)
    expect(damaged).toBe(false)
    expect(state.step).toBe('brief')
  })

  it('reset keeps a solved mission solved with its stars', async () => {
    await saveMission('explore', { ...busy, step: 'payoff' }, 2)
    await resetMission('explore', 'shipyard')
    const rec = await db.progress.get('explore:shipyard')
    expect(rec).toMatchObject({ status: 'solved', stars: 2 })
    expect((await loadMission('explore', mission)).state.step).toBe('brief')
  })

  it('a state from the reducer survives a round trip', async () => {
    const s = missionReducer(initialState(mission, true), { type: 'next' }, mission)
    await saveMission('explore', s, 0)
    expect((await loadMission('explore', mission)).state).toEqual(s)
  })
})
