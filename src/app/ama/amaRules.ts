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
import { compareText } from '../../content/exp1Compare'
import type { ExperimentDefinition } from '../../content/types'
import { evaluateCompletion, explanationOpen, missedLookNote, pendingLookNote } from '../../sim/completion'
import { apparatusStatus, type ExperimentSessionState } from '../../sim/experiment'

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

/** A key that changes when the learner's situation changes, so the ladder restarts at 1. */
export function amaLabContextKey(state: ExperimentSessionState): string {
  return `${state.phase}:${state.attempt}:${state.explainIndex}:${state.explainDone ? 'done' : 'open'}`
}

/** Labels of apparatus still missing or not valid, from the lab's own check. */
function setupProblems(def: ExperimentDefinition, state: ExperimentSessionState): string[] {
  return apparatusStatus(def, state.apparatus).problems.map((p) => {
    const id = p.slice(p.indexOf(':') + 1)
    return def.variables.find((v) => v.id === id)?.label ?? id
  })
}

export function amaForLab(def: ExperimentDefinition, state: ExperimentSessionState, level: number): AmaLine {
  switch (state.phase) {
    case 'setup': {
      const problems = setupProblems(def, state)
      if (problems.length > 0) return ladder('setup-missing', [a.setupMissing(problems.join(', ')), a.setupMissingHow], level)
      return ladder('setup-ready', [a.setupReady], level)
    }
    case 'predict':
      return ladder('predict', [a.predictLook, a.predictNoPenalty], level)
    case 'run':
    case 'observe': {
      const evaluation = evaluateCompletion(def, state)
      const next = evaluation.missing[0]?.conditionLabel
      const lines: string[] = [a.observeLook]
      // Exp1 15–20 minutes: the learner's own note comes before anything else.
      if (pendingLookNote(def, state)) lines.push(a.observeNoteFirst)
      else if (missedLookNote(def, state)) lines.push(a.observeNoteMissed)
      else if (next) lines.push(a.observeNext(next))
      else if (!state.explainDone) lines.push(explanationOpen(def, state) ? a.observeExplain : a.observeAllFirst)
      if (def.assumptions[0]) lines.push(a.observeModel(def.assumptions[0]))
      return ladder('observe', lines, level)
    }
    case 'explain': {
      const item = def.explanation[state.explainIndex]
      if (!item) return ladder('explain-none', [a.explainEvidence], level)
      const tried = state.explainAttempts.filter((x) => x.itemId === item.id && !x.correct)
      const lines: string[] = [a.explainEvidence]
      if (item.hint) lines.push(item.hint)
      lines.push(tried.length > 0 ? tried.at(-1)!.feedback : a.explainTryFirst)
      return ladder(`explain:${item.id}${tried.length > 0 ? ':tried' : ''}`, lines, level)
    }
    case 'complete':
      return ladder('complete', [a.complete], level)
  }
}

/** Exp1 four-cup comparison: study prompts for the step on the bench, never a result. */
export function amaForCompare(step: 'mix' | 'predict' | 'watch', level: number): AmaLine {
  return ladder(`compare-${step}`, [...compareText.ama[step]], level)
}

/** Field Scan: safety first, then how to look, then what a photo cannot tell. */
export function amaForFieldScan(level: number): AmaLine {
  return ladder('field-scan', [a.fieldSafety, a.fieldLook, a.fieldLimits], level)
}

/** After an experimental AI suggestion: look for yourself, you may disagree, what a photo cannot show. */
export function amaForFieldSuggestion(level: number): AmaLine {
  return ladder('field-suggestion', [a.fieldSuggestionLook, a.fieldSuggestionDisagree, a.fieldLimits], level)
}
