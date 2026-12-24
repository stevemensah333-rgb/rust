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

const inLook = (minutes: number, look: ObservationLookDef): boolean => minutes >= look.minutes && minutes <= (look.maxMinutes ?? look.minutes)

/** The timed look a learner-recorded channel belongs to, if any. */
function noteLook(def: ExperimentDefinition, channelId: string): ObservationLookDef | undefined {
  const lookId = def.channels.find((c) => c.id === channelId)?.lookId
  return lookId === undefined ? undefined : def.looks?.find((l) => l.id === lookId)
}

/**
 * The rules version an attempt's trial runs under: the stamp on its first
 * trial checkpoint, 1 for an unstamped (older) trial, or the definition's
 * current version for an attempt whose trial has not run yet.
 */
export function attemptRulesVersion(def: ExperimentDefinition, state: ExperimentSessionState, attempt: number): number {
  const first = state.checkpoints.find((c) => c.kind === 'trial' && c.attempt === attempt)
  if (first) return first.rulesVersion ?? 1
  return def.completion.rulesVersion ?? 1
}

/**
 * The learner-recorded channel whose note comes before a guide example at
 * this look (Exp1's 15–20-minute note), or undefined. Only a look that has a
 * guide example (not noReference) and a note channel of its own has one, so
 * every other experiment and look is untouched.
 */
export function noteBeforeExampleChannel(def: ExperimentDefinition, lookId: string): string | undefined {
  const look = def.looks?.find((l) => l.id === lookId)
  if (!look || look.noReference) return undefined
  return def.channels.find((c) => c.derivation === 'learner-recorded' && c.lookId === lookId)?.id
}

/**
 * May the guide example at this look be shown for this attempt? Always, except
 * where a note comes first (see noteBeforeExampleChannel) and this attempt runs
 * under rules that ask for it: then only once the attempt has that note
 * (an "I could not tell" note counts).
 */
export function guideExampleOpen(def: ExperimentDefinition, state: ExperimentSessionState, attempt: number, lookId: string): boolean {
  const channelId = noteBeforeExampleChannel(def, lookId)
  if (channelId === undefined) return true
  const version = attemptRulesVersion(def, state, attempt)
  const asked = def.completion.conditions.some((c) =>
    c.evidence.some((e) => e.kind === 'learner-note' && e.channelId === channelId && version >= (e.fromRulesVersion ?? 1)),
  )
  if (!asked) return true
  return state.learnerObservations.some((o) => o.channelId === channelId && o.attempt === attempt)
}

/**
 * Reading channels whose guide example is still held back for this attempt:
 * the channels a 'reading' requirement ties to a look whose note must come
 * first (see guideExampleOpen). Empty for every experiment without such a
 * look, so only Exp1's 15–20-minute guide example is ever hidden.
 */
export function hiddenGuideChannels(def: ExperimentDefinition, state: ExperimentSessionState, attempt: number): Set<string> {
  const hidden = new Set<string>()
  for (const look of def.looks ?? []) {
    if (noteBeforeExampleChannel(def, look.id) === undefined || guideExampleOpen(def, state, attempt, look.id)) continue
    for (const condition of def.completion.conditions) {
      for (const e of condition.evidence) if (e.kind === 'reading' && e.lookId === look.id) hidden.add(e.channelId)
    }
  }
  return hidden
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
      const from = evidence.fromRulesVersion
      if (from === undefined) {
        const attempts = new Set(trials.map((c) => c.attempt))
        return state.learnerObservations.some((o) => o.channelId === evidence.channelId && attempts.has(o.attempt))
      }
      // A note added by a rules change (Exp1's 15–20-minute note). A trial
      // recorded under the older rules (no stamp) keeps them: reaching the
      // note's look is enough, as before. Only stamped trials need the note,
      // in their own attempt. Nothing is awarded that the old rule did not give.
      const look = noteLook(def, evidence.channelId)
      const old = trials.filter((c) => (c.rulesVersion ?? 1) < from)
      if (old.some((c) => look === undefined || inLook(c.simulatedMinutes, look))) return true
      const attempts = new Set(trials.filter((c) => (c.rulesVersion ?? 1) >= from).map((c) => c.attempt))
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
 * The look whose note the running trial still owes before it may move on
 * (Exp1's 15–20 minutes under rules version 2), or undefined. Until that note
 * is saved (which shows the guide example and locks the note), the trial may
 * not pass the look, go on to observe or open the explanation, because each
 * of those would show the guide's outcome first. Older, unstamped trials and
 * the other experiments never owe one.
 */
export function pendingLookNote(def: ExperimentDefinition, state: ExperimentSessionState): ObservationLookDef | undefined {
  return unnotedLooks(def, state).find((l) => state.simulatedMinutes <= lookEnd(l))
}

/**
 * The look whose note the running trial can no longer write, because its clock
 * is already past the look (only a session saved before 24 Dec 2026 round 3
 * can be there: since then the clock cannot pass an owed look). The trial just
 * lacks the note, so it does not count for completion (see evidenceMet); the
 * learner may continue to observe and start a new trial, but the explanation
 * stays closed for this trial and its guide example stays hidden.
 */
export function missedLookNote(def: ExperimentDefinition, state: ExperimentSessionState): ObservationLookDef | undefined {
  return unnotedLooks(def, state).find((l) => state.simulatedMinutes > lookEnd(l))
}

const lookEnd = (l: ObservationLookDef): number => l.maxMinutes ?? l.minutes

function unnotedLooks(def: ExperimentDefinition, state: ExperimentSessionState): ObservationLookDef[] {
  if (state.phase !== 'run' && state.phase !== 'observe') return []
  return (def.looks ?? []).filter((l) => noteBeforeExampleChannel(def, l.id) !== undefined && !guideExampleOpen(def, state, state.attempt, l.id))
}

/**
 * C07: may the learner open the explanation yet? Always, unless the definition
 * asks for every required condition's evidence first (Exp2's ranking).
 */
export function explanationOpen(def: ExperimentDefinition, state: ExperimentSessionState): boolean {
  // Observe before reveal: the explanation describes outcomes, so it waits for an owed note.
  if (pendingLookNote(def, state) !== undefined || missedLookNote(def, state) !== undefined) return false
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
