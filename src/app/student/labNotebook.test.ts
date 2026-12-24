import { describe, expect, it } from 'vitest'
import { experimentDefFor } from '../../content/experimentDefs'
import { experiments } from '../../content/experiments'
import { experimentReducer, initialExperimentState, type ExperimentAction } from '../../sim/experiment'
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

describe('A14: the notebook repeats real evidence per condition', () => {
  it('lists each condition the learner ran, with the bench reading and their own note', () => {
    const cond = def.completion.conditions.find((c) => !c.optional)!
    let state = runCondition(def, initialExperimentState(def), cond)
    const note = { channelId: 'own-note', attempt: state.attempt, text: '  The needle moved.  ', value: null, unit: '' }
    state = { ...state, learnerObservations: [...state.learnerObservations, note] }
    const entry = labNotebookEntry(exp, def, state)!
    expect(entry.conditions.map((c) => c.conditionId)).toEqual([cond.id])
    expect(entry.conditions[0]!.label).toBe(cond.label)
    expect(entry.conditions[0]!.bench.length).toBeGreaterThan(0)
    expect(entry.conditions[0]!.notes.map((n) => n.text)).toContain('The needle moved.')
    // Everything else still needed is listed by its official label; nothing is invented.
    const required = def.completion.conditions.filter((c) => !c.optional && c.id !== cond.id).map((c) => c.label)
    expect(entry.stillNeeded).toEqual(required)
    expect(entry.explanation).toBe('to-do')
  })

  it('a completed lab needs nothing more', () => {
    const entry = labNotebookEntry(exp, def, completeOfficially(def))!
    expect(entry.stillNeeded).toEqual([])
    expect(entry.explanation).toBe('passed')
    expect(entry.conditions.filter((c) => !c.optional)).toHaveLength(def.completion.conditions.filter((c) => !c.optional).length)
  })

  it('pre-C04 trials without apparatus are never attributed to a condition', () => {
    const cond = def.completion.conditions[0]!
    const ran = runCondition(def, initialExperimentState(def), cond)
    const legacy = { ...ran, checkpoints: ran.checkpoints.map(({ apparatus: _a, ...c }) => c) }
    expect(labNotebookEntry(exp, def, legacy)?.conditions ?? []).toEqual([])
  })
})

describe('Exp1 rules version 2: the 15–20-minute guide example waits for the trial’s note', () => {
  const exp1 = experiments.find((e) => e.id === 'corrosion-exposure')!
  const def1 = experimentDefFor('corrosion-exposure')!
  const at15 = () =>
    [
      { type: 'setVariable', id: 'medium', value: 'water' },
      { type: 'next' },
      { type: 'predict', choiceId: 'water' },
      { type: 'next' },
      { type: 'advanceTime', minutes: 15 },
    ].reduce((s, a) => experimentReducer(s, a as ExperimentAction, def1), initialExperimentState(def1))

  it('leaves the guide observation out of the notebook until the note is in, then lists it with the note', () => {
    const before = labNotebookEntry(exp1, def1, at15())!
    expect(before.conditions[0]!.bench.map((b) => b.channelId)).not.toContain('early-observation')
    const after = labNotebookEntry(
      exp1,
      def1,
      experimentReducer(at15(), { type: 'recordObservation', channelId: 'fifteen-twenty-look', text: 'TEST: looks the same', certainty: 'observed' }, def1),
    )!
    expect(after.conditions[0]!.bench.map((b) => b.channelId)).toContain('early-observation')
    expect(after.conditions[0]!.notes.map((n) => n.text)).toEqual(['TEST: looks the same'])
  })
})

describe('A14: bench lines are what the learner saw, never a model expectation', () => {
  it('leaves out expectation and role channels in every lab', async () => {
    const { experimentDefs } = await import('../../content/experimentDefs')
    for (const d of experimentDefs) {
      const e = experiments.find((x) => x.id === d.experimentId)!
      const entry = labNotebookEntry(e, d, completeOfficially(d))!
      const labels = entry.conditions.flatMap((c) => c.bench.map((o) => o.label))
      expect(labels.length, d.experimentId).toBeGreaterThan(0)
      for (const label of labels) expect(label, d.experimentId).not.toMatch(/expected|anode|cathode/i)
    }
  })
})
