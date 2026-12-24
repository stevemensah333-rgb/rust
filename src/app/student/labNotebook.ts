// Pure derivation for the Notebook page: one entry per official lab the
// learner has actually worked on, read from the canonical saved session and
// the same completion rule the lab, Tasks and teacher reports use (C04).
// No React, no DOM. Nothing here is a score: it repeats what was recorded.
import type { Experiment } from '../../content/experiments'
import type { ExperimentDefinition, ObservationDerivationKind } from '../../content/types'
import { evaluateCompletion, hiddenGuideChannels, trialsForCondition, type InvestigationStatus } from '../../sim/completion'
import type { ExperimentSessionState, LearnerObservation, ObservationSummary } from '../../sim/experiment'

/**
 * Bench channels that show what the learner would see or read (A14). Model
 * expectations ("tarnish change expected", "coating expected") and the
 * anode/cathode roles are interpretation, so the notebook leaves them out.
 */
const OBSERVED_DERIVATIONS: ReadonlySet<ObservationDerivationKind> = new Set<ObservationDerivationKind>([
  'guide-cell-potential',
  'displacement-expectation', // Exp2's bench outcome per metal ("rapid reaction — copper deposit…")
  'quick-silver-appearance',
  'plating-appearance',
  'steel-wool-early',
  'steel-wool-late',
  'polycoat-reaction',
])

/** What the learner recorded for one official condition (A14). */
export interface NotebookConditionRecord {
  conditionId: string
  label: string
  optional: boolean
  /** Simulated minutes of the latest trial for this condition. */
  simulatedMinutes: number
  /** The virtual bench's observations at that latest trial (model output, not a measurement). */
  bench: (ObservationSummary & { label: string })[]
  /** The learner's own notes from the trials of this condition, oldest first. */
  notes: Pick<LearnerObservation, 'text' | 'certainty'>[]
}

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
  /** Conditions with at least one recorded trial, in definition order (A14). */
  conditions: NotebookConditionRecord[]
  /** Required conditions still missing evidence, by label, in definition order. */
  stillNeeded: string[]
  /** 'none' when the lab has no explanation step. */
  explanation: 'passed' | 'to-do' | 'none'
}

/** Null when the lab holds no evidence yet (opening a lab is not progress). */
export function labNotebookEntry(
  exp: Experiment,
  def: ExperimentDefinition,
  state: ExperimentSessionState,
): LabNotebookEntry | null {
  const evaluation = evaluateCompletion(def, state)
  const { status } = evaluation
  const reflection = state.reflection.trim()
  if (status === 'not-started' && reflection === '') return null
  const first = state.predictionHistory[0]

  const conditions: NotebookConditionRecord[] = []
  for (const condition of def.completion.conditions) {
    const trials = trialsForCondition(state, condition)
    const latest = trials.at(-1)
    if (!latest) continue
    const attempts = new Set(trials.map((c) => c.attempt))
    conditions.push({
      conditionId: condition.id,
      label: condition.label,
      optional: condition.optional === true,
      simulatedMinutes: latest.simulatedMinutes,
      bench: latest.observations.flatMap((o) => {
        const channel = def.channels.find((c) => c.id === o.channelId)
        // Exp1 15–20 minutes: a guide example still waiting for its trial's note is left out (rules version 2).
        if (hiddenGuideChannels(def, state, latest.attempt).has(o.channelId)) return []
        return channel && OBSERVED_DERIVATIONS.has(channel.derivation) ? [{ ...o, label: channel.label }] : []
      }),
      notes: state.learnerObservations
        .filter((o) => attempts.has(o.attempt) && o.text.trim() !== '')
        .map((o) => ({ text: o.text.trim(), certainty: o.certainty })),
    })
  }

  const stillNeeded = [...new Set(evaluation.missing.map((r) => r.conditionLabel))]
  const hasExplanation = def.completion.explanation !== 'none' && def.explanation.length > 0

  return {
    experimentId: exp.id,
    number: exp.number,
    title: exp.title,
    status: status === 'not-started' ? 'attempted' : status,
    prediction: first ? (def.prediction.choices.find((c) => c.id === first.choiceId)?.text ?? null) : null,
    trials: state.checkpoints.filter((c) => c.kind === 'trial').length,
    ownNotes: state.learnerObservations.length,
    reflection,
    conditions,
    stillNeeded,
    explanation: !hasExplanation ? 'none' : evaluation.explanationPassed ? 'passed' : 'to-do',
  }
}
