// The bridge from the foundry game to the lab: six ordinary trials, then the
// learner's own ranking and answers, all through the session reducer.
import { foundryText as t, signs } from '../../content/exp2Foundry'
import { simulation } from '../../content/simulation'
import type { ExperimentDefinition } from '../../content/types'
import { deriveAllObservations, experimentReducer, type ExperimentAction, type ExperimentSessionState } from '../../sim/experiment'
import { applyAll } from '../../ui/labframe/compareModel'
import { foundryReflection, type FoundryState } from './foundryModel'

const RANK_ITEM = 'displacement-order'

/** The domain's outcome code for one metal. */
export function outcomeOf(def: ExperimentDefinition, metal: string): string | undefined {
  const o = deriveAllObservations(def, { specimenMetal: metal }, simulation, 0).find((x) => x.channelId === 'displacement')
  return o?.status === 'reading' && typeof o.value === 'string' ? o.value : undefined
}

const lower = (v: FoundryState['tubes'][number]) => (v ?? '').toLowerCase()

/** Records the six tubes as trials and opens the explanation. Null when the lab refuses. */
export function commitTubes(def: ExperimentDefinition, session: ExperimentSessionState, v: FoundryState): ExperimentSessionState | null {
  let s = session
  // A trial left open in the earlier lab bench is finished with this tube's prediction first.
  if (s.phase === 'predict') s = applyAll(def, s, [{ type: 'predict', choiceId: v.predicted[0] ?? 'nothing' }, { type: 'next' }]) ?? s
  if (s.phase !== 'setup') s = experimentReducer(s, { type: 'retry' }, def)
  if (s.phase !== 'setup') return null
  // Setup may already hold a metal; setting the same value again would look like a refusal.
  if ('specimenMetal' in s.apparatus) s = experimentReducer(s, { type: 'setVariable', id: 'specimenMetal', value: null }, def)
  const actions = v.tubes.flatMap((metal, i): ExperimentAction[] => {
    const text = (v.notes[i] ?? []).map((id) => signs.find((x) => x.id === id)!.text).join(', ')
    return [
      { type: 'setVariable', id: 'specimenMetal', value: metal },
      { type: 'next' },
      { type: 'predict', choiceId: v.predicted[i]! },
      { type: 'next' },
      { type: 'recordObservation', channelId: 'observed-change', text, certainty: text === '' ? 'not-observed' : 'observed' },
      { type: 'next' },
      ...(i < v.tubes.length - 1 ? ([{ type: 'retry' }] as const) : []),
    ]
  })
  const done = applyAll(def, s, actions)
  if (!done) return null
  const logged = saveLog(def, done, v)
  return logged.explainDone ? logged : experimentReducer(logged, { type: 'next' }, def)
}

export const saveLog = (def: ExperimentDefinition, s: ExperimentSessionState, v: FoundryState): ExperimentSessionState =>
  experimentReducer(s, { type: 'setReflection', text: foundryReflection(v, t.logNames, s.reflection) }, def)

/**
 * Gives the lab one answer. The learner ranks the metals before the questions,
 * but the lab asks for the ranking near the end, so the orders they really
 * checked are handed over, wrong ones included, when that item comes up.
 */
export function answerLab(def: ExperimentDefinition, session: ExperimentSessionState, v: FoundryState, itemId: string, choice: string): ExperimentSessionState {
  let s = session
  const now = () => (s.phase === 'explain' ? def.explanation[s.explainIndex]?.id : undefined)
  const rank = () => {
    if (now() !== RANK_ITEM) return
    for (const order of v.rankTries) s = experimentReducer(s, { type: 'answerExplain', answer: order.map(lower) }, def)
  }
  rank()
  if (now() === itemId) s = experimentReducer(s, { type: 'answerExplain', answer: [choice] }, def)
  rank()
  if (s.explainDone && s.phase === 'observe') s = experimentReducer(s, { type: 'next' }, def)
  return s
}
