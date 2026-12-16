// Why a pair can't be graded. Pure TypeScript; the words live in strings.ts.
import type { MetalId } from '../content/types'
import { galvanicCouple, isUnconfirmedPair } from '../sim'

export type UngradedReason = 'unconfirmed' | 'close'

/** Null when the pair can be graded; otherwise why not. Matches gradePrediction in flow.ts. */
export function ungradedReason(pair: [MetalId, MetalId]): UngradedReason | null {
  if (isUnconfirmedPair(pair[0], pair[1])) return 'unconfirmed'
  return galvanicCouple(pair[0], pair[1]).anode === null ? 'close' : null
}
