// Official completion of a cKit experiment (V3.1 C04). Completion is derived
// from the experiment's requirement data (ExperimentDefinition.completion)
// and the session's saved evidence trail — never from visited screens, the
// session phase or an old flag. Plain TypeScript: no React, no DOM.
import type {
  CompletionConditionDef,
  CompletionEvidenceDef,
  CompletionMatchValue,
  ExperimentDefinition,
  ObservationLookDef,
} from '../content/types'
import type { ApparatusValue, EvidenceCheckpoint, ExperimentSessionState } from './experiment'

/** One learner's standing on one official experiment. Only 'completed' and 'mastered' count as done. */
export type InvestigationStatus = 'not-started' | 'attempted' | 'completed' | 'mastered'

export interface RequirementResult {
  conditionId: string
  conditionLabel: string
  evidence: CompletionEvidenceDef
  /** Stable id: `${conditionId}:${kind}:${channelId}`. */
  id: string
  optional: boolean
  met: boolean
}

export interface CompletionEvaluation {
  status: InvestigationStatus
  /** Every required condition's required evidence is present and the explanation (if required) was passed. */
  complete: boolean
  explanationPassed: boolean
  /** Every requirement, required and optional, in definition order. */
  requirements: RequirementResult[]
  /** Required requirements not yet met. */
  missing: RequirementResult[]
}

/** The look a trial is at for these simulated minutes, or null between looks / without looks. */
export function lookAt(def: ExperimentDefinition, minutes: number): ObservationLookDef | null {
  return def.looks?.find((l) => minutes >= l.minutes && minutes <= (l.maxMinutes ?? l.minutes)) ?? null
}

function matches(apparatus: Record<string, ApparatusValue>, match: Record<string, CompletionMatchValue>): boolean {
  return Object.entries(match).every(([id, want]) => {
    const have = apparatus[id]
    if (have === undefined) return false
    return Array.isArray(want) ? (want as readonly ApparatusValue[]).includes(have) : have === want
  })
}

function trialCheckpoints(state: ExperimentSessionState): (EvidenceCheckpoint & { apparatus: Record<string, ApparatusValue> })[] {
  // Checkpoints saved before C04 carry no apparatus: they cannot be attributed
  // to a condition, so they never count (no legacy completion is invented).
  return state.checkpoints.filter(
    (c): c is EvidenceCheckpoint & { apparatus: Record<string, ApparatusValue> } => c.kind === 'trial' && c.apparatus !== undefined,
  )
}

function evidenceMet(
  def: ExperimentDefinition,
  state: ExperimentSessionState,
  condition: CompletionConditionDef,
  evidence: CompletionEvidenceDef,
): boolean {
  const trials = trialCheckpoints(state).filter((c) => matches(c.apparatus, condition.match))
  switch (evidence.kind) {
    case 'reading': {
      const look = evidence.lookId ? def.looks?.find((l) => l.id === evidence.lookId) : undefined
      if (evidence.lookId && !look) return false
      return trials.some((c) => {
        if (look && (c.simulatedMinutes < look.minutes || c.simulatedMinutes > (look.maxMinutes ?? look.minutes))) return false
        if (evidence.minMinutes !== undefined && c.simulatedMinutes < evidence.minMinutes) return false
        return c.observations.some((o) => o.channelId === evidence.channelId && o.status === 'reading')
      })
    }
    case 'no-reading':
      return trials.some((c) =>
        c.observations.some((o) => o.channelId === evidence.channelId && o.status === 'unavailable' && o.reason === evidence.reason),
      )
    case 'learner-note': {
      const attempts = new Set(trials.map((c) => c.attempt))
      return state.learnerObservations.some((o) => o.channelId === evidence.channelId && attempts.has(o.attempt))
    }
  }
}

/** True when every explanation item has been answered correctly at least once (the explanation checkpoint exists). */
function explanationPassed(def: ExperimentDefinition, state: ExperimentSessionState): boolean {
  if (def.completion.explanation === 'none' || def.explanation.length === 0) return true
  return state.checkpoints.some((c) => c.kind === 'explanation')
}

/** Every explanation item's first recorded answer was correct (needs the full answer history). */
function explanationFirstTryAll(def: ExperimentDefinition, state: ExperimentSessionState): boolean {
  if (def.explanation.length === 0) return true
  return def.explanation.every((item) => state.explainAttempts.find((a) => a.itemId === item.id)?.correct === true)
}

export function evaluateCompletion(def: ExperimentDefinition, state: ExperimentSessionState): CompletionEvaluation {
  const requirements: RequirementResult[] = []
  for (const condition of def.completion.conditions) {
    for (const evidence of condition.evidence) {
      requirements.push({
        conditionId: condition.id,
        conditionLabel: condition.label,
        evidence,
        id: `${condition.id}:${evidence.kind}:${evidence.channelId}`,
        optional: condition.optional === true || evidence.optional === true,
        met: evidenceMet(def, state, condition, evidence),
      })
    }
  }
  const missing = requirements.filter((r) => !r.optional && !r.met)
  const passed = explanationPassed(def, state)
  const complete = missing.length === 0 && passed
  const started =
    state.checkpoints.some((c) => c.kind === 'trial') || state.learnerObservations.length > 0 || state.explainAttempts.length > 0
  const status: InvestigationStatus = complete
    ? explanationFirstTryAll(def, state)
      ? 'mastered'
      : 'completed'
    : started
      ? 'attempted'
      : 'not-started'
  return { status, complete, explanationPassed: passed, requirements, missing }
}

/** Convenience: completed or mastered. */
export function isOfficiallyComplete(def: ExperimentDefinition, state: ExperimentSessionState): boolean {
  return evaluateCompletion(def, state).complete
}

/**
 * C07: may the learner open the explanation yet? Always, unless the definition
 * asks for every required condition's evidence first (Exp2's ranking).
 */
export function explanationOpen(def: ExperimentDefinition, state: ExperimentSessionState): boolean {
  if (!def.explainAfterAllConditions) return true
  return evaluateCompletion(def, state).missing.length === 0
}

/**
 * The trial checkpoints that count for one official condition, oldest first
 * (A14 notebook). Pre-C04 checkpoints without apparatus never match.
 */
export function trialsForCondition(state: ExperimentSessionState, condition: CompletionConditionDef): EvidenceCheckpoint[] {
  return trialCheckpoints(state).filter((c) => matches(c.apparatus, condition.match))
}
