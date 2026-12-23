// Field Scan v1 decision policy: pure, positive-only, abstains by default.
//
// Experimental policy from the v1 handoff (23 Dec 2026, §1 and §2): the learner
// must say the object is known to be metal; a finite raw score of at least 0.98
// gives "possible corrosion"; anything else abstains. v1 never says "no
// corrosion", "clean" or "safe". The 0.98 cut was chosen on reused evidence
// (external 233 set: 59/96 corrosion suggested, 0/9 clean, 4/128 non-metal),
// not on an untouched holdout, so release stays disabled.
//
// The result carries no score: scores are uncalibrated, are never shown as a
// percentage and are never saved (store_score: false in the team contract).

import { ALLOWLISTED_MODELS, FIELD_SCAN_RELEASE_GATES, type FieldScanModelContract, type FieldScanReleaseGates, inferenceReleased } from './contract'

export type MetalAnswer = 'yes' | 'no' | 'unsure'

export interface FieldScanPolicy {
  readonly id: string
  readonly version: string
  readonly modelId: string
  readonly modelVersion: string
  readonly modelSha256: string
  readonly outputName: string
  readonly requiresConfirmedMetal: true
  /** Raw score at or above this gives the one positive suggestion. */
  readonly positiveCutoff: number
  /** v1 has no negative class: always null. */
  readonly negativeCutoff: null
  readonly releaseEnabled: boolean
}

export const V1_POSITIVE_ONLY_POLICY: FieldScanPolicy = Object.freeze({
  id: 'fieldscan-v1-positive-only',
  version: '1',
  modelId: 'fieldscan-v1-fp16',
  modelVersion: '1.0.0-experimental',
  modelSha256: '8caffd42c3b39d8ae05e122c97675053c7e17f360f329ccdde3bf4e0fca2ab19',
  outputName: 'corrosion_score',
  requiresConfirmedMetal: true,
  positiveCutoff: 0.98,
  negativeCutoff: null,
  releaseEnabled: false,
})

export function policyProblems(p: FieldScanPolicy, allowlist: readonly FieldScanModelContract[] = ALLOWLISTED_MODELS): string[] {
  const out: string[] = []
  const c = allowlist.find((m) => m.id === p.modelId && m.version === p.modelVersion)
  if (!c) out.push('model-not-allowlisted')
  else {
    if (c.model.sha256 !== p.modelSha256) out.push('model-hash-mismatch')
    if (c.output.name !== p.outputName) out.push('output-name-mismatch')
  }
  if (p.requiresConfirmedMetal !== true) out.push('metal-confirmation-required')
  if (p.negativeCutoff !== null) out.push('negative-class-not-supported')
  if (typeof p.positiveCutoff !== 'number' || !Number.isFinite(p.positiveCutoff) || p.positiveCutoff <= 0.5 || p.positiveCutoff > 1) out.push('bad-positive-cutoff')
  return out
}

/** One finished model run, exactly as the engine returned it. */
export interface ModelRun {
  modelId: string
  modelVersion: string
  modelSha256: string
  outputName: string
  values: ArrayLike<number>
}

export type Suggestion =
  | { kind: 'unavailable'; reason: 'not-released' | 'invalid-policy' | 'model-mismatch' }
  | { kind: 'abstain'; reason: 'metal-not-confirmed' | 'below-cutoff' | 'invalid-output' | 'image-unreadable' }
  | { kind: 'possible-corrosion' }

/** Whether the model may run at all for this learner answer (never for no/unsure). */
export function mayRunModel(policy: FieldScanPolicy, metal: MetalAnswer, gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES): boolean {
  return inferenceReleased(gates) && policy.releaseEnabled && policyProblems(policy).length === 0 && metal === 'yes'
}

export function decideSuggestion(
  policy: FieldScanPolicy,
  metal: MetalAnswer,
  run: ModelRun | null,
  gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES,
): Suggestion {
  if (!inferenceReleased(gates) || policy.releaseEnabled !== true) return { kind: 'unavailable', reason: 'not-released' }
  return decideFromRun(policy, metal, run)
}

/**
 * The score rule shared by the (closed) release path and the experimental
 * demo: allowlisted policy, confirmed metal, one finite score in [0, 1] from
 * the exact model, positive only at or above the cutoff, otherwise abstain.
 */
function decideFromRun(policy: FieldScanPolicy, metal: MetalAnswer, run: ModelRun | null): Suggestion {
  if (policyProblems(policy).length > 0) return { kind: 'unavailable', reason: 'invalid-policy' }
  if (metal !== 'yes') return { kind: 'abstain', reason: 'metal-not-confirmed' }
  if (!run) return { kind: 'abstain', reason: 'invalid-output' }
  if (run.modelId !== policy.modelId || run.modelVersion !== policy.modelVersion || run.modelSha256 !== policy.modelSha256 || run.outputName !== policy.outputName) {
    return { kind: 'unavailable', reason: 'model-mismatch' }
  }
  if (!run.values || run.values.length !== 1) return { kind: 'abstain', reason: 'invalid-output' }
  const score = run.values[0]
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) return { kind: 'abstain', reason: 'invalid-output' }
  return score >= policy.positiveCutoff ? { kind: 'possible-corrosion' } : { kind: 'abstain', reason: 'below-cutoff' }
}

// ---------------------------------------------------------------------------
// Experimental demo (owner decision, 23 Dec 2026, after C11 failed: 2/32
// corrosion photos suggested at 0.98). A private, explicitly opted-in
// hackathon demonstration with locally imported, hash-verified files. It is
// NOT a release: FIELD_SCAN_RELEASE_GATES stay false and releaseEnabled stays
// false. Same model, same 0.98 positive-only rule, same wording; nothing is
// saved and nothing changes a task or official progress.

export interface DemoState {
  /** The person on this device turned the experimental demo on. */
  optedIn: boolean
  /** All pack files are stored here and matched the allowlisted hashes. */
  packVerified: boolean
}

export const V1_DEMO_POLICY: FieldScanPolicy = Object.freeze({ ...V1_POSITIVE_ONLY_POLICY, id: 'fieldscan-v1-positive-only-demo' })

/** Whether the demo may run the model for this learner answer (never for no/unsure). */
export function mayRunDemo(policy: FieldScanPolicy, metal: MetalAnswer, demo: DemoState): boolean {
  return demo.optedIn && demo.packVerified && policyProblems(policy).length === 0 && metal === 'yes'
}

export function decideDemoSuggestion(policy: FieldScanPolicy, metal: MetalAnswer, run: ModelRun | null, demo: DemoState): Suggestion {
  if (!demo.optedIn || !demo.packVerified) return { kind: 'unavailable', reason: 'not-released' }
  return decideFromRun(policy, metal, run)
}
