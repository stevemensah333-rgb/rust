// Test-only driver (never imported by app code): walks an official experiment
// through the real reducer, one trial per completion condition, making every
// required look and note, so tests reach official completion the same way a
// learner must. No science is asserted or invented here — readings come from
// the domain; learner notes are labelled test text.
import type { ApparatusVariableDef, CompletionConditionDef, ExperimentDefinition, ExplanationItemDef } from '../content/types'
import {
  experimentReducer,
  initialExperimentState,
  type ApparatusValue,
  type ExperimentAction,
  type ExperimentSessionState,
} from '../sim/experiment'

export function correctAnswer(item: ExplanationItemDef): string[] {
  switch (item.kind) {
    case 'single':
      return [item.correctChoiceId]
    case 'multiple':
      return [...item.correctChoiceIds]
    case 'sequence':
      return [...item.correctOrder]
  }
}

/** A valid wrong answer for an item (used to record a first-try miss). */
export function wrongAnswer(item: ExplanationItemDef): string[] {
  switch (item.kind) {
    case 'single':
      return [item.choices.find((c) => c.id !== item.correctChoiceId)!.id]
    case 'multiple':
      return [item.choices.find((c) => !item.correctChoiceIds.includes(c.id))!.id]
    case 'sequence':
      return [...item.correctOrder].reverse()
  }
}

export interface KitOptions {
  /** Also run optional conditions and optional looks. */
  includeOptional?: boolean
  /** Explanation items answered wrong once before the right answer (first-try misses). */
  missFirst?: string[]
  /** Prediction choice for every trial (default: the first choice). */
  predict?: string
  /** Condition ids to run (default: every required condition, in order). */
  only?: string[]
  /** Stop before answering the explanation (leaves it unpassed). */
  skipExplanation?: boolean
}

function step(def: ExperimentDefinition, s: ExperimentSessionState, a: ExperimentAction): ExperimentSessionState {
  return experimentReducer(s, a, def)
}

function defaultValue(v: ApparatusVariableDef): ApparatusValue | undefined {
  switch (v.kind) {
    case 'boolean':
      return true
    case 'option':
    case 'metal':
      return v.options?.[0]
    default:
      return undefined
  }
}

/** Sets up, predicts and runs one trial for a condition, making its looks and notes. Leaves the trial in observe. */
export function runCondition(
  def: ExperimentDefinition,
  start: ExperimentSessionState,
  condition: CompletionConditionDef,
  opts: KitOptions = {},
): ExperimentSessionState {
  let s = start
  for (const v of def.variables) {
    const want = condition.match[v.id]
    const value = want === undefined ? (v.required ? defaultValue(v) : undefined) : Array.isArray(want) ? want[0] : want
    if (value !== undefined) s = step(def, s, { type: 'setVariable', id: v.id, value: value as ApparatusValue })
  }
  const minMinutes = Math.max(0, ...condition.evidence.map((e) => (e.kind === 'reading' ? (e.minMinutes ?? 0) : 0)))
  if (!def.looks?.length && minMinutes > 0) s = step(def, s, { type: 'setSimulatedMinutes', minutes: 60 })
  s = step(def, s, { type: 'next' })
  s = step(def, s, { type: 'predict', choiceId: opts.predict ?? def.prediction.choices[0]!.id })
  s = step(def, s, { type: 'next' })
  const noteChannels = def.channels.filter((c) => c.derivation === 'learner-recorded')
  const note = (channelId: string) => step(def, s, { type: 'recordObservation', channelId, text: `TEST NOTE: ${condition.id} ${channelId}`, certainty: 'observed' })
  for (const look of def.looks ?? []) {
    if (look.optional && !opts.includeOptional) continue
    if (look.minutes > s.simulatedMinutes) s = step(def, s, { type: 'advanceTime', minutes: look.minutes })
    for (const c of noteChannels.filter((ch) => ch.lookId === look.id)) s = note(c.id)
  }
  for (const c of noteChannels.filter((ch) => ch.lookId === undefined)) s = note(c.id)
  return step(def, s, { type: 'next' }) // run → observe
}

/** Passes the explanation from the observe stage, with optional first-try misses. */
export function passExplanation(def: ExperimentDefinition, s: ExperimentSessionState, missFirst: string[] = []): ExperimentSessionState {
  s = step(def, s, { type: 'next' }) // observe → explain
  for (const item of def.explanation) {
    if (missFirst.includes(item.id)) s = step(def, s, { type: 'answerExplain', answer: wrongAnswer(item) })
    s = step(def, s, { type: 'answerExplain', answer: correctAnswer(item) })
  }
  return s
}

/** Runs every (required, or selected) condition and passes the explanation once. */
export function completeOfficially(def: ExperimentDefinition, opts: KitOptions = {}): ExperimentSessionState {
  const conditions = def.completion.conditions.filter((c) =>
    opts.only ? opts.only.includes(c.id) : opts.includeOptional || !c.optional,
  )
  let s = initialExperimentState(def)
  conditions.forEach((condition, i) => {
    if (i > 0) s = step(def, s, { type: 'retry' })
    s = runCondition(def, s, condition, opts)
    if (!s.explainDone && !opts.skipExplanation) s = passExplanation(def, s, opts.missFirst)
    else s = step(def, s, { type: 'next' }) // observe → complete when every requirement is met
  })
  return s
}
