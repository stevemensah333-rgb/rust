// Suggestion -> the one short line a learner would see (after release).
// 'unavailable' shows the manual path; abstentions all say the same thing so
// the learner cannot read a hidden score from different wordings.

import { strings } from '../content/strings'
import type { Suggestion } from './policy'

export function suggestionText(s: Suggestion): string {
  const t = strings.fieldScanModel
  if (s.kind === 'possible-corrosion') return t.possibleCorrosion
  if (s.kind === 'abstain') return s.reason === 'metal-not-confirmed' ? t.metalNeeded : t.cannotTell
  return t.unavailable
}
