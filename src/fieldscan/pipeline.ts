// Photo bytes -> model input -> one of the three outcomes. Browser only.
// The checker's Web Worker (checker.worker.ts) runs exactly this; the
// preprocessing browser test and the parity harness use the same functions.
// Decoded pixels and the input tensor are dropped as soon as the run ends.

import { decodeUprightRgba } from './imageInput'
import type { FieldScanEngine } from './ortEngine'
import { type CheckOutcome, type UnsuitableReason, decideOutcome } from './policy'
import { chwToModelInput, preprocessRgbaToChw } from './preprocess'

/**
 * Smallest upright side accepted (pixels). An input-quality limit, not a
 * science value: icons and thumbnails much smaller than the 160 x 160 model
 * input carry too little detail to check.
 */
export const MIN_IMAGE_SIDE = 64

export type InputResult = { ok: true; chw: Uint8Array; width: number; height: number } | { ok: false; reason: string }

/** Decodes upright and resizes to the 160 x 160 planar bytes. Pixels are dropped afterwards. */
export async function imageBytesToChw(bytes: Uint8Array, signal?: AbortSignal): Promise<InputResult> {
  const decoded = await decodeUprightRgba(bytes, signal)
  if (!decoded.ok) return decoded
  if (signal?.aborted) return { ok: false, reason: 'aborted' }
  if (Math.min(decoded.width, decoded.height) < MIN_IMAGE_SIDE) return { ok: false, reason: 'too-small' }
  const chw = preprocessRgbaToChw(decoded.rgba, decoded.width, decoded.height)
  return { ok: true, chw, width: decoded.width, height: decoded.height }
}

export function unsuitableReason(inputReason: string): UnsuitableReason {
  switch (inputReason) {
    case 'too-large-file':
    case 'too-many-pixels':
      return 'too-large'
    case 'too-small':
      return 'too-small'
    case 'empty':
    case 'unsupported-format':
    case 'unreadable-header':
      return 'unsupported-format'
    default:
      return 'decode-failed'
  }
}

/** The whole check for one in-memory photo. Any failure is "couldn't check", never a guess. */
export async function checkPhoto(engine: FieldScanEngine, bytes: Uint8Array, signal?: AbortSignal): Promise<CheckOutcome> {
  let input: InputResult
  try {
    input = await imageBytesToChw(bytes, signal)
  } catch {
    return { kind: 'unsuitable', reason: 'decode-failed' }
  }
  if (!input.ok) return { kind: 'unsuitable', reason: unsuitableReason(input.reason) }
  try {
    const run = await engine.run(chwToModelInput(input.chw), signal)
    if (run.modelId !== engine.contract.id || run.modelVersion !== engine.contract.version) return { kind: 'unsuitable', reason: 'invalid-output' }
    return decideOutcome(run.values, engine.contract)
  } catch {
    return { kind: 'unsuitable', reason: 'runtime-failed' }
  }
}
