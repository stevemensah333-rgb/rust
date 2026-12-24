// REGRESSION (C01 finding, fixed in C04): the reported Corrosion Exposure
// attempt showed "complete" after one container at one look plus the
// explanation. These were `it.fails` reproductions in C01; C04 made official
// completion depend on the experiment's requirements, so they now pass as
// ordinary regression tests and must keep passing.
//
// No science is asserted here: the tests drive the real Exp1 definition
// through the real reducer and ask whether the session claims completion.
import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../content/experimentDefs'
import type { ExperimentDefinition } from '../content/types'
import { correctAnswer } from '../test/completionKit'
import { evaluateCompletion } from './completion'
import {
  completionSummary,
  experimentReducer,
  initialExperimentState,
  type ExperimentAction,
  type ExperimentSessionState,
} from './experiment'

const def: ExperimentDefinition = experimentDefs.find((d) => d.experimentId === 'corrosion-exposure')!

function run(state: ExperimentSessionState, actions: ExperimentAction[]): ExperimentSessionState {
  return actions.reduce((s, a) => experimentReducer(s, a, def), state)
}

/** One container, moved to the given look, prediction made, every explanation item answered correctly. */
function singleTrialThenExplain(medium: string, lookMinutes: number): ExperimentSessionState {
  let s = run(initialExperimentState(def), [
    { type: 'setVariable', id: 'medium', value: medium },
    { type: 'next' }, // setup → predict
    { type: 'predict', choiceId: 'peroxideSalt' },
    { type: 'next' }, // predict → run (trial at the initial look)
  ])
  if (lookMinutes > 0) s = run(s, [{ type: 'advanceTime', minutes: lookMinutes }])
  // Rules version 2: the 15–20-minute note comes before moving on (before it, Continue is refused).
  if (lookMinutes >= 15) s = run(s, [{ type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST NOTE', certainty: 'observed' }])
  s = run(s, [
    { type: 'next' }, // run → observe
    { type: 'next' }, // observe → explain
  ])
  for (const item of def.explanation) s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(item) }, def)
  return s
}

describe('REGRESSION (C01 → C04): Exp1 is not complete after one container', () => {
  it('sanity: the fixture really passes the explanation with one container', () => {
    const s = singleTrialThenExplain('water', 15)
    expect(s.explainDone).toBe(true)
    expect(s.checkpoints.some((c) => c.kind === 'explanation')).toBe(true)
    expect(new Set(s.checkpoints.filter((c) => c.kind === 'trial').map((c) => c.attempt)).size).toBe(1)
  })

  it('one container at the 15-minute look is not a complete Exp1 attempt', () => {
    const s = singleTrialThenExplain('water', 15)
    expect(s.phase).not.toBe('complete')
    expect(s.phase).toBe('observe')
    expect(completionSummary(def, s)).toBeNull()
    const evaluation = evaluateCompletion(def, s)
    expect(evaluation.status).toBe('attempted')
    // The other three liquids are still needed, and this liquid's own initial and 5-minute notes.
    expect(new Set(evaluation.missing.map((r) => r.conditionId))).toEqual(new Set(['water', 'saltWater', 'peroxide', 'peroxideSalt']))
  })

  it('a trial that never left the initial look (no readings at all) is not complete', () => {
    const s = singleTrialThenExplain('saltWater', 0)
    expect(s.observations?.every((o) => o.status === 'unavailable')).toBe(true)
    expect(s.phase).not.toBe('complete')
    expect(completionSummary(def, s)).toBeNull()
  })
})
