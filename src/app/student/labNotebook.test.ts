import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { experiments } from '../../content/experiments'
import { initialExperimentState } from '../../sim/experiment'
import { completeOfficially, runCondition } from '../../test/completionKit'
import { labNotebookEntry } from './labNotebook'

const exp = experiments.find((e) => e.id === 'fruit-juice-objective')!
const def = experimentDefFor(exp.id)!

describe('labNotebookEntry', () => {
  it('is empty for a lab that was only opened', () => {
    expect(labNotebookEntry(exp, def, initialExperimentState(def))).toBeNull()
  })

  it('keeps a reflection even before any trial', () => {
    const state = { ...initialExperimentState(def), reflection: '  I think the juice matters.  ' }
    expect(labNotebookEntry(exp, def, state)).toMatchObject({ status: 'attempted', reflection: 'I think the juice matters.', trials: 0, prediction: null })
  })

  it('repeats the recorded first prediction and trial count, and the canonical completion status', () => {
    const state = completeOfficially(def)
    const entry = labNotebookEntry(exp, def, state)!
    const first = state.predictionHistory[0]!
    expect(entry.prediction).toBe(def.prediction.choices.find((c) => c.id === first.choiceId)!.text)
    expect(entry.trials).toBe(state.checkpoints.filter((c) => c.kind === 'trial').length)
    expect(['completed', 'mastered']).toContain(entry.status)
  })

  it('reports a single trial as attempted, never completed', () => {
    const cond = def.completion.conditions[0]!
    const state = runCondition(def, initialExperimentState(def), cond)
    expect(labNotebookEntry(exp, def, state)?.status).toBe('attempted')
  })
})
