// C01 baseline audit (V3.1 playbook): reproduces the reported Corrosion
// Exposure attempt that shows "complete" while observations are missing.
//
// These are `it.fails` tests: each states the CORRECT expectation and is
// expected to fail against the current rule. They pass today because the
// defect exists. When C04 introduces the per-experiment completion validator,
// they start failing — delete the `.fails` (or the file) as part of C04.
//
// No science is asserted here: the tests only drive the real Exp1 definition
// through the real reducer and ask whether the session claims completion.
import { describe, expect, it } from 'vitest'
import { experimentDefs } from '../content/experimentDefs'
import type { ExperimentDefinition, ExplanationItemDef } from '../content/types'
import {
  completionSummary,
  experimentReducer,
  initialExperimentState,
  type ExperimentAction,
  type ExperimentSessionState,
} from './experiment'

const def: ExperimentDefinition = experimentDefs.find((d) => d.experimentId === 'corrosion-exposure')!

function correctAnswer(item: ExplanationItemDef): string[] {
  switch (item.kind) {
    case 'single':
      return [item.correctChoiceId]
    case 'multiple':
      return [...item.correctChoiceIds]
    case 'sequence':
      return [...item.correctOrder]
  }
}

function run(state: ExperimentSessionState, actions: ExperimentAction[]): ExperimentSessionState {
  return actions.reduce((s, a) => experimentReducer(s, a, def), state)
}

/** One container at one simulated time, prediction made, every explanation item answered correctly. */
function singleTrialThenExplain(medium: string, minutes: number): ExperimentSessionState {
  let s = run(initialExperimentState(def), [
    { type: 'setVariable', id: 'medium', value: medium },
    { type: 'setSimulatedMinutes', minutes },
    { type: 'next' }, // setup → predict
    { type: 'predict', choiceId: 'peroxideSalt' },
    { type: 'next' }, // predict → run (trial)
    { type: 'next' }, // run → observe
    { type: 'next' }, // observe → explain
  ])
  for (const item of def.explanation) s = experimentReducer(s, { type: 'answerExplain', answer: correctAnswer(item) }, def)
  return s
}

function trialsWithReadings(s: ExperimentSessionState): Set<string> {
  const trials = new Set<string>()
  for (const cp of s.checkpoints) {
    if (cp.kind !== 'trial') continue
    if (cp.observations.some((o) => o.status === 'reading')) trials.add(String(cp.attempt))
  }
  return trials
}

describe('KNOWN-BUG REPRODUCTION (C01, fix in C04): Exp1 premature completion — rule defect, not legacy state', () => {
  it('sanity: the fixture really reaches the explain stage and answers every item', () => {
    const s = singleTrialThenExplain('water', 15)
    expect(s.explainDone).toBe(true)
    // Only one container was ever set up, and the 24 h look was never reached.
    expect(s.checkpoints.filter((c) => c.kind === 'trial')).toHaveLength(1)
    expect(s.observations?.find((o) => o.channelId === 'late-observation')?.status).toBe('unavailable')
    expect(trialsWithReadings(s).size).toBe(1)
  })

  it.fails('one container at the 15-minute look is not a complete Exp1 attempt', () => {
    const s = singleTrialThenExplain('water', 15)
    expect(s.phase).not.toBe('complete')
    expect(completionSummary(def, s)).toBeNull()
  })

  it.fails('a trial with zero simulated minutes (no readings at all) is not complete', () => {
    const s = singleTrialThenExplain('saltWater', 0)
    expect(s.observations?.every((o) => o.status === 'unavailable')).toBe(true)
    expect(s.phase).not.toBe('complete')
    expect(completionSummary(def, s)).toBeNull()
  })
})
