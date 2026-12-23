// Photo bytes -> v1 model input -> (gated) suggestion. Browser only.
// Used by the future Field Scan UI and by the preprocessing browser test.

import { decodeUprightRgba } from './imageInput'
import type { FieldScanEngine } from './ortEngine'
import { type DemoState, type FieldScanPolicy, type MetalAnswer, type Suggestion, decideDemoSuggestion, decideSuggestion, mayRunDemo, mayRunModel } from './policy'
import { chwToModelInput, preprocessRgbaToChw } from './preprocess'
import { FIELD_SCAN_RELEASE_GATES, type FieldScanReleaseGates } from './contract'

export type InputResult = { ok: true; chw: Uint8Array; width: number; height: number } | { ok: false; reason: string }

/** Decodes upright and resizes to the 160 x 160 planar bytes. Pixels are dropped afterwards. */
export async function imageBytesToChw(bytes: Uint8Array, signal?: AbortSignal): Promise<InputResult> {
  const decoded = await decodeUprightRgba(bytes, signal)
  if (!decoded.ok) return decoded
  if (signal?.aborted) return { ok: false, reason: 'aborted' }
  const chw = preprocessRgbaToChw(decoded.rgba, decoded.width, decoded.height)
  return { ok: true, chw, width: decoded.width, height: decoded.height }
}

/**
 * The whole gated path. Returns 'unavailable' without decoding anything when
 * the release gates are closed, and never runs the model unless the learner
 * said the object is metal. A failure is an abstention, never a failed task.
 */
export async function suggestForImage(
  bytes: Uint8Array,
  metal: MetalAnswer,
  engine: FieldScanEngine | null,
  policy: FieldScanPolicy,
  signal?: AbortSignal,
  gates: FieldScanReleaseGates = FIELD_SCAN_RELEASE_GATES,
): Promise<Suggestion> {
  if (!mayRunModel(policy, metal, gates)) return decideSuggestion(policy, metal, null, gates)
  if (!engine) return { kind: 'unavailable', reason: 'not-released' }
  const input = await imageBytesToChw(bytes, signal)
  if (!input.ok) return { kind: 'abstain', reason: 'image-unreadable' }
  try {
    const run = await engine.run(chwToModelInput(input.chw), signal)
    return decideSuggestion(policy, metal, run, gates)
  } catch {
    return { kind: 'abstain', reason: 'invalid-output' }
  }
}

/**
 * The experimental demo path (owner decision, 23 Dec 2026): the same decode,
 * preprocessing and 0.98 positive-only rule, gated on the person's opt-in and
 * a verified local pack instead of the (still closed) release gates. Never
 * runs the model unless the learner said the object is metal.
 */
export async function suggestForImageDemo(
  bytes: Uint8Array,
  metal: MetalAnswer,
  engine: FieldScanEngine | null,
  policy: FieldScanPolicy,
  demo: DemoState,
  signal?: AbortSignal,
): Promise<Suggestion> {
  if (!mayRunDemo(policy, metal, demo)) return decideDemoSuggestion(policy, metal, null, demo)
  if (!engine) return { kind: 'unavailable', reason: 'not-released' }
  const input = await imageBytesToChw(bytes, signal)
  if (!input.ok) return { kind: 'abstain', reason: 'image-unreadable' }
  try {
    const run = await engine.run(chwToModelInput(input.chw), signal)
    return decideDemoSuggestion(policy, metal, run, demo)
  } catch {
    return { kind: 'abstain', reason: 'invalid-output' }
  }
}
