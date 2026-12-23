// Pure derivation for the Notebook page: one entry per official lab the
// learner has actually worked on, read from the canonical saved session and
// the same completion rule the lab, Tasks and teacher reports use (C04).
// No React, no DOM. Nothing here is a score: it repeats what was recorded.
import type { Experiment } from '../../content/experiments'
import type { ExperimentDefinition } from '../../content/types'
import { evaluateCompletion, type InvestigationStatus } from '../../sim/completion'
import type { ExperimentSessionState } from '../../sim/experiment'

export interface LabNotebookEntry {
  experimentId: string
  number: number
  title: string
  status: Exclude<InvestigationStatus, 'not-started'>
  /** The learner's own first prediction, in the words they chose; null before predicting. */
  prediction: string | null
  /** Trials the lab recorded as evidence checkpoints. */
  trials: number
  /** Observations the learner typed or chose themselves. */
  ownNotes: number
  /** The learner's reflection, trimmed; empty when none. */
  reflection: string
}

/** Null when the lab holds no evidence yet (opening a lab is not progress). */
export function labNotebookEntry(
  exp: Experiment,
  def: ExperimentDefinition,
  state: ExperimentSessionState,
): LabNotebookEntry | null {
  const { status } = evaluateCompletion(def, state)
  const reflection = state.reflection.trim()
  if (status === 'not-started' && reflection === '') return null
  const first = state.predictionHistory[0]
  return {
    experimentId: exp.id,
    number: exp.number,
    title: exp.title,
    status: status === 'not-started' ? 'attempted' : status,
    prediction: first ? (def.prediction.choices.find((c) => c.id === first.choiceId)?.text ?? null) : null,
    trials: state.checkpoints.filter((c) => c.kind === 'trial').length,
    ownNotes: state.learnerObservations.length,
    reflection,
  }
}
