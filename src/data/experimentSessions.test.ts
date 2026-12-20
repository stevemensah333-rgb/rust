import { beforeEach, describe, expect, it } from 'vitest'
import { experimentDefFor } from '../content/experimentDefs'
import { experimentReducer, initialExperimentState, type ExperimentAction } from '../sim/experiment'
import { clearAllData } from './backup'
import { db } from './db'
import { loadExperimentSession, saveExperimentSession } from './experimentSessions'

const def = experimentDefFor('fruit-juice-objective')
if (!def) throw new Error('fruit-juice-objective def missing')

const run = (actions: ExperimentAction[]) => actions.reduce((s, a) => experimentReducer(s, a, def), initialExperimentState(def))

const midSession = () =>
  run([
    { type: 'setVariable', id: 'metalA', value: 'Fe' },
    { type: 'setVariable', id: 'metalB', value: 'Cu' },
    { type: 'setVariable', id: 'electrolyte', value: 'seawater' },
    { type: 'setVariable', id: 'meterConnected', value: true },
    { type: 'next' },
    { type: 'predict', choiceId: 'A' },
  ])

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('experiment session persistence (device-local meta records)', () => {
  it('a fresh profile loads a fresh session, not damaged', async () => {
    const { state, damaged } = await loadExperimentSession('explore', def)
    expect(damaged).toBe(false)
    expect(state).toEqual(initialExperimentState(def))
  })

  it('saves and resumes a session mid-flow (predict phase, apparatus intact)', async () => {
    const before = midSession()
    await saveExperimentSession('explore', before)
    const { state, damaged } = await loadExperimentSession('explore', def)
    expect(damaged).toBe(false)
    expect(state).toEqual(before)
    // And it can continue: running the trial from the resumed state works.
    const continued = experimentReducer(state, { type: 'next' }, def)
    expect(continued.phase).toBe('run')
    expect(continued.prediction?.grade).toBe('right')
  })

  it('sessions are keyed per profile and per experiment', async () => {
    await saveExperimentSession('explore', midSession())
    const otherProfile = await loadExperimentSession('ama', def)
    expect(otherProfile.state.phase).toBe('setup')
    const otherDef = experimentDefFor('corrosion-exposure')!
    const otherExperiment = await loadExperimentSession('explore', otherDef)
    expect(otherExperiment.state.experimentId).toBe('corrosion-exposure')
    expect(otherExperiment.state.phase).toBe('setup')
  })

  it('a damaged stored checkpoint loads fresh with damaged: true', async () => {
    await db.meta.put({ key: 'experimentSession:explore:fruit-juice-objective', value: { version: 2, bogus: true }, schemaVersion: 3 })
    const { state, damaged } = await loadExperimentSession('explore', def)
    expect(damaged).toBe(true)
    expect(state).toEqual(initialExperimentState(def))
  })

  it('a stored v1 checkpoint migrates on load', async () => {
    const running = run([
      { type: 'setVariable', id: 'metalA', value: 'Fe' },
      { type: 'setVariable', id: 'metalB', value: 'Cu' },
      { type: 'setVariable', id: 'electrolyte', value: 'seawater' },
      { type: 'setVariable', id: 'meterConnected', value: true },
      { type: 'next' },
      { type: 'predict', choiceId: 'A' },
      { type: 'next' },
    ])
    await db.meta.put({
      key: 'experimentSession:explore:fruit-juice-objective',
      value: {
        version: 1,
        experimentId: def.experimentId,
        state: {
          experimentId: def.experimentId,
          phase: 'observe',
          attempt: 1,
          apparatus: running.apparatus,
          prediction: running.prediction,
          observations: running.observations,
          explainIndex: 0,
          explainFirstTry: def.explanation.map(() => true),
          explainDone: false,
          hint: null,
        },
      },
      schemaVersion: 3,
    })
    const { state, damaged } = await loadExperimentSession('explore', def)
    expect(damaged).toBe(false)
    expect(state.phase).toBe('observe')
    expect(state.predictionHistory).toHaveLength(1)
    expect(state.checkpoints).toHaveLength(1)
  })

  it('clearing all local data also clears saved sessions', async () => {
    await saveExperimentSession('explore', midSession())
    await clearAllData()
    const { state, damaged } = await loadExperimentSession('explore', def)
    expect(damaged).toBe(false)
    expect(state).toEqual(initialExperimentState(def))
  })
})
