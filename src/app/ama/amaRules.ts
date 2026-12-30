// Ama, the deterministic offline guide (V3.1 A16). Pure TypeScript: no
// React, no DOM, no model, no network. Given the real lab or Field Scan
// context and how many hints the learner has asked for, it returns one
// short line with a stable rule id.
//
// Ama only reuses text that is already reviewed or traced:
// - the lab's own apparatus checks and condition labels,
// - each explanation item's reviewed hint and corrective feedback,
// - the definition's stated model limits,
// - plain study-skill prompts in src/content/strings.ts (`ama`), which make
//   no scientific claim.
// The ladder runs: 1 look again → 2 clue → 3 explanation and next step.
// Level 3 in the explanation stage opens only after the learner has tried
// that question (never a full answer before an attempt). Nothing is shown
// unless the learner asks.
import { strings } from '../../content/strings'

const a = strings.ama

export interface AmaLine {
  /** Stable id: which rule spoke (for tests and later teacher summaries). */
  ruleId: string
  /** 1-based step on the ladder this line is. */
  level: number
  /** The highest step available here right now. */
  maxLevel: number
  text: string
}

/** Ladder for one context: the lines in order. The learner moves up one at a time. */
function ladder(context: string, lines: string[], level: number): AmaLine {
  const maxLevel = lines.length
  const step = Math.min(Math.max(1, level), maxLevel)
  return { ruleId: `${context}:${step}`, level: step, maxLevel, text: lines[step - 1]! }
}

/** Field Scan: safety first, then how to look, then what a photo cannot tell. */
export function amaForFieldScan(level: number): AmaLine {
  return ladder('field-scan', [a.fieldSafety, a.fieldLook, a.fieldLimits], level)
}

/** After a rust checker result: look for yourself, you may disagree, what a photo cannot show. */
export function amaForFieldSuggestion(level: number): AmaLine {
  return ladder('field-suggestion', [a.fieldSuggestionLook, a.fieldSuggestionDisagree, a.fieldLimits], level)
}
