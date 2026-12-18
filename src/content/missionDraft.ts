import type { MetalId } from './types'

/**
 * Pre-guide design-only shapes. These are not consumed by `missions`, the reducer, or persistence;
 * they allow the proposed alternatives to be reviewed without inventing kit steps or answer keys.
 */
export type MissionExperimentDraft =
  | { kind: 'galvanic-pair' }
  | { kind: 'surface-comparison'; pendingGuide: true }
  | { kind: 'protection-scenario'; pendingGuide: true }

export type MissionPredictionDraft =
  | { kind: 'galvanic-pair'; prompt: string; pair: [MetalId, MetalId] }
  | {
      kind: 'qualitative-outcome'
      prompt: string
      choices: { id: string; text: string }[]
      graded: false
      pendingGuide: true
      pendingScience: true
    }

export interface MissionFlowDraft {
  experiment: MissionExperimentDraft
  prediction: MissionPredictionDraft
}

/** Pure checks for draft shape only; they do not approve a procedure or scientific answer. */
export function missionFlowDraftProblems(draft: MissionFlowDraft): string[] {
  const problems: string[] = []
  const { prediction } = draft
  if (prediction.prompt.trim() === '') problems.push('Prediction prompt must not be empty')

  if (prediction.kind === 'galvanic-pair') {
    if (prediction.pair[0] === prediction.pair[1]) problems.push('A galvanic-pair draft needs two different metals')
    return problems
  }

  if (prediction.choices.length < 2) problems.push('A qualitative-outcome draft needs at least two choices')
  const ids = new Set<string>()
  for (const choice of prediction.choices) {
    if (choice.id.trim() === '') problems.push('Qualitative-outcome choice id must not be empty')
    else if (ids.has(choice.id)) problems.push(`Duplicate qualitative-outcome choice id "${choice.id}"`)
    ids.add(choice.id)
    if (choice.text.trim() === '') problems.push(`Qualitative-outcome choice "${choice.id}" must have text`)
  }
  return problems
}
