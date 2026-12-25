// Field Scan rust checker: the decision rule. Pure.
//
// Exactly three outcomes (owner decision, 25 Dec 2026):
//   score >= the locked 0.55 cut -> possible corrosion
//   score <  0.55                -> no obvious corrosion (never "no corrosion")
//   anything else                -> unsuitable ("we couldn't check this photo")
// The score is an uncalibrated model output, not a probability. It never
// leaves the checker: outcomes carry no number, and nothing here is saved.

import { type FieldScanModelContract, FIELD_SCAN_RUST_CHECKER } from './contract'

export type UnsuitableReason =
  | 'unsupported-format'
  | 'too-large'
  | 'too-small'
  | 'decode-failed'
  | 'invalid-output'
  | 'runtime-failed'

export type CheckOutcome =
  | { kind: 'possible-corrosion' }
  | { kind: 'no-obvious-corrosion' }
  | { kind: 'unsuitable'; reason: UnsuitableReason }

/** The model's output values -> one of the three outcomes. Invalid output is never guessed. */
export function decideOutcome(values: ArrayLike<number> | null | undefined, c: FieldScanModelContract = FIELD_SCAN_RUST_CHECKER): CheckOutcome {
  if (!values || values.length !== 1) return { kind: 'unsuitable', reason: 'invalid-output' }
  const score = values[0]
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) return { kind: 'unsuitable', reason: 'invalid-output' }
  return score >= c.decision.threshold ? { kind: 'possible-corrosion' } : { kind: 'no-obvious-corrosion' }
}
